import assert from 'node:assert/strict';
import test from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import { pool } from '../src/db/pool';
import { listStageTests } from '../src/modules/admin/admin.stage-tests.controller';

test('stage-test listing normalizes pagination and preserves all-status filters', async (t) => {
  const calls: Array<{ query: string; parameters: unknown }> = [];
  t.mock.method(pool, 'execute', async (query: unknown, parameters?: unknown) => {
    const sql = String(query);
    calls.push({ query: sql, parameters });
    return [sql.includes('COUNT(*) AS total') ? [{ total: 7 }] : [], []];
  });

  const run = async (query: Record<string, string>) => {
    let responseBody: unknown;
    await listStageTests(
      { query } as unknown as Request,
      { json: (body: unknown) => { responseBody = body; } } as unknown as Response,
      ((error?: unknown) => { if (error) throw error; }) as NextFunction,
    );
    return responseBody;
  };

  assert.deepEqual(await run({
    stageId: '3',
    status: 'all',
    search: 'reading',
    page: '2.5',
    pageSize: '1000',
  }), {
    success: true,
    data: { items: [], total: 7, page: 2, page_size: 100 },
  });
  assert.match(calls[0].query, /st\.archived_at IS NULL/);
  assert.match(calls[1].query, /st\.archived_at IS NULL/);
  assert.match(calls[1].query, /LIMIT 100 OFFSET 100/);
  assert.deepEqual(calls[0].parameters, [3, '%reading%', '%reading%', '%reading%']);
  assert.deepEqual(calls[1].parameters, calls[0].parameters);

  assert.deepEqual(await run({}), {
    success: true,
    data: { items: [], total: 7, page: 1, page_size: 20 },
  });
  assert.match(calls[3].query, /LIMIT 20 OFFSET 0/);
  assert.doesNotMatch(calls[3].query, /LIMIT \?|OFFSET \?/);
  assert.deepEqual(calls[3].parameters, []);
});
