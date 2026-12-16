import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../src/db/pool';
import { getLastActivityAt } from '../src/modules/buddy/buddy.repository';

test('Buddy match activity orders by the declared match ID, not TiDB hidden row ID', async (t) => {
  let query = '';
  let parameters: unknown;
  t.mock.method(pool, 'execute', async (sql: unknown, values?: unknown) => {
    query = String(sql);
    parameters = values;
    return [[{ last_activity: new Date(0) }], []];
  });

  assert.equal(await getLastActivityAt(42), null);
  assert.match(query, /ORDER BY m\.created_at DESC, m\.id DESC\s+LIMIT 1/);
  assert.doesNotMatch(query, /_tidb_rowid/i);
  assert.deepEqual(parameters, [42, 42, 42, 42, 42]);
});
