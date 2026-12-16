import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../src/db/pool';
import {
  getCoachConversationHistory,
  getConversationHistory,
} from '../src/modules/ai/ai.repository';

test('conversation history sends integer SQL limits as literals, not bind arguments', async (t) => {
  const calls: Array<{ query: string; parameters: unknown }> = [];
  t.mock.method(pool, 'execute', async (query: unknown, parameters?: unknown) => {
    calls.push({ query: String(query), parameters });
    return [[], []];
  });

  await getConversationHistory(7);
  await getCoachConversationHistory(8, 4);
  await getCoachConversationHistory(9);

  assert.match(calls[0].query, /LIMIT 20$/);
  assert.deepEqual(calls[0].parameters, [7]);
  assert.match(calls[1].query, /LIMIT 8$/);
  assert.deepEqual(calls[1].parameters, [8, 'engorace:buddy-destinations:v1\n%']);
  assert.doesNotMatch(calls[2].query, /LIMIT/);
  assert.deepEqual(calls[2].parameters, [9, 'engorace:buddy-destinations:v1\n%']);
});
