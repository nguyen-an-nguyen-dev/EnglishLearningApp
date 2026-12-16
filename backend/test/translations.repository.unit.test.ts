import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../src/db/pool';
import { trimTranslations } from '../src/modules/translations/translations.repository';

test('translation history cleanup uses a safe literal limit', async (t) => {
  const calls: Array<{ query: string; parameters: unknown }> = [];
  t.mock.method(pool, 'execute', async (query: unknown, parameters?: unknown) => {
    calls.push({ query: String(query), parameters });
    return [{ affectedRows: 2 }, []];
  });

  assert.equal(await trimTranslations(42, 10), 2);
  assert.match(calls[0].query, /LIMIT 10/);
  assert.deepEqual(calls[0].parameters, [42, 42]);

  await trimTranslations(43, Number.NaN);
  assert.match(calls[1].query, /LIMIT 10/);
  assert.deepEqual(calls[1].parameters, [43, 43]);
});
