import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = randomBytes(48).toString('hex');
}

let server: Server;
let baseUrl = '';
let email = '';
let token = '';
let testPool: typeof import('../src/db/pool').pool;
const originalFetch = globalThis.fetch;

async function api(path: string, init: RequestInit = {}, authenticated = true): Promise<Response> {
  return originalFetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(authenticated ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

before(async () => {
  const [{ app }, db] = await Promise.all([
    import('../src/app'),
    import('../src/db/pool'),
  ]);
  testPool = db.pool;
  server = app.listen(0);
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server failed to bind.');
  baseUrl = `http://127.0.0.1:${address.port}`;
  email = `speech-int-${randomUUID()}@example.test`;

  const register = await originalFetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Speech Integration Test', email, password: 'correct-horse-7' }),
  });
  assert.equal(register.status, 201);

  const login = await originalFetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'correct-horse-7' }),
  });
  assert.equal(login.status, 200);
  const body = await login.json() as { data?: { token?: string } };
  token = body.data?.token ?? '';
  assert.ok(token, 'expected JWT token from test login');
});

after(async () => {
  globalThis.fetch = originalFetch;
  if (email && testPool) {
    await testPool.execute('DELETE FROM users WHERE email = ?', [email]);
  }
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  if (testPool) {
    await testPool.end();
  }
});

test('speech status advertises the providers without leaking keys', async () => {
  const response = await api('/api/speech/status', {}, false);
  assert.equal(response.status, 200);
  const body = await response.json() as { data: { backend: boolean; maxBytes: number } };
  assert.equal(typeof body.data.backend, 'boolean');
  assert.equal(typeof body.data.maxBytes, 'number');
  assert.equal(JSON.stringify(body).includes('apiKey'), false);
});

test('transcribe rejects a missing session and a non-audio content type', async () => {
  const anonymous = await originalFetch(`${baseUrl}/api/speech/transcribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'audio/webm' },
    body: new Uint8Array([1, 2, 3]),
  });
  assert.equal(anonymous.status, 401);

  const text = await api('/api/speech/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: 'not audio',
  });
  assert.equal(text.status, 415);
});

test('a real recorded clip is transcribed by the configured provider', async (t) => {
  const statusBody = await (await api('/api/speech/status', {}, false)).json() as {
    data: { backend: boolean };
  };
  if (!statusBody.data.backend) return t.skip('no transcription provider configured');

  const audio = await originalFetch('https://nvipkuzzxmoquhfpuedg.supabase.co/storage/v1/object/public/english-media/listening/A1.mp3');
  assert.equal(audio.status, 200, 'fixture audio must be reachable');
  const bytes = new Uint8Array(await audio.arrayBuffer());

  const response = await api('/api/speech/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'audio/mpeg' },
    body: bytes,
  });
  assert.equal(response.status, 200);
  const body = await response.json() as {
    data: { text: string; language: string | null; provider: 'assemblyai'; model: string | null };
  };
  assert.match(body.data.text.toLowerCase(), /good morning/);
  assert.equal(body.data.provider, 'assemblyai');
});
