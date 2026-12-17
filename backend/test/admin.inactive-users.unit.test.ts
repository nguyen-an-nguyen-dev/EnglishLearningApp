import assert from 'node:assert/strict';
import test from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import { pool } from '../src/db/pool';
import { listInactiveUsers } from '../src/modules/admin/admin.controller';

test('inactive-user listing handles empty results and sends safe pagination to TiDB', async (t) => {
  const calls: Array<{ query: string; parameters: unknown }> = [];
  t.mock.method(pool, 'execute', async (query: unknown, parameters?: unknown) => {
    calls.push({ query: String(query), parameters });
    return [[], []];
  });

  const run = async (query: Record<string, string>) => {
    let responseBody: unknown;
    await listInactiveUsers(
      { query } as unknown as Request,
      { json: (body: unknown) => { responseBody = body; } } as unknown as Response,
      ((error?: unknown) => { if (error) throw error; }) as NextFunction,
    );
    return responseBody;
  };

  assert.deepEqual(await run({ days: '7', limit: '50' }), {
    success: true,
    data: { users: [], days: 7, limit: 50 },
  });
  assert.match(calls[0].query, /activity\.last_activity_at IS NULL/);
  assert.match(calls[0].query, /LIMIT 50$/);
  assert.doesNotMatch(calls[0].query, /LIMIT \?/);
  assert.deepEqual(calls[0].parameters, [7]);

  assert.deepEqual(await run({ days: '999', limit: '500' }), {
    success: true,
    data: { users: [], days: 90, limit: 100 },
  });
  assert.match(calls[1].query, /LIMIT 100$/);
  assert.deepEqual(calls[1].parameters, [90]);

  assert.deepEqual(await run({}), {
    success: true,
    data: { users: [], days: 7, limit: 50 },
  });
  assert.match(calls[2].query, /LIMIT 50$/);
  assert.deepEqual(calls[2].parameters, [7]);
});
