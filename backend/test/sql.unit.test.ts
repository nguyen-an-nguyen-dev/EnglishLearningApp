import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeSqlInteger } from '../src/db/sql';

test('normalizes safe integer SQL bounds and falls back for invalid values', () => {
  assert.equal(normalizeSqlInteger('12', 5, 1), 12);
  assert.equal(normalizeSqlInteger(12.9, 5, 1), 12);
  assert.equal(normalizeSqlInteger(undefined, 5, 1), 5);
  assert.equal(normalizeSqlInteger(0, 5, 1), 5);
  assert.equal(normalizeSqlInteger('1; DROP TABLE matches', 5, 1), 5);
  assert.equal(normalizeSqlInteger(Number.MAX_SAFE_INTEGER + 1, 5, 1), 5);
  assert.equal(normalizeSqlInteger(-1, 0), 0);
});
