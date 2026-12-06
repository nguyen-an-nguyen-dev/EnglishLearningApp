import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allocateQuotas,
  buildSkillBreakdown,
  evaluateItemFlags,
  selectQuestionsByBlueprint,
} from '../src/modules/stage-tests/stage-tests.blueprint';
import { applyStageGating, buildLessonStates } from '../src/modules/learning/learning.service';
import type { BankQuestionRow } from '../src/modules/stage-tests/stage-tests.types';

function makeQuestion(id: number, skill: 'vocabulary' | 'grammar' | 'reading', difficulty: number): BankQuestionRow {
  return {
    id,
    stage_id: 1,
    lesson_id: null,
    question_text: `Q${id}`,
    question_type: 'multiple_choice',
    explanation: 'Exp',
    audio_url: null,
    word_bank: null,
    difficulty: difficulty <= 2 ? 'beginner' : difficulty === 3 ? 'intermediate' : 'advanced',
    cefr_level: 'A1',
    skill,
    topic: 'Greetings',
    grammar_point: null,
    difficulty_level: difficulty,
    cognitive_level: 'understand',
    source_reference: 'Oxford 3000 – A1',
    is_for_final_test: 1,
    sort_order: id,
    archived_at: null,
  } as BankQuestionRow;
}

test('allocateQuotas distributes weights proportionally and sums exactly to total', () => {
  const q = allocateQuotas({ easy: 30, medium: 50, hard: 20 }, 10);
  assert.deepEqual(q, { easy: 3, medium: 5, hard: 2 });
});

test('selectQuestionsByBlueprint matches skill/difficulty quotas and avoids previously seen questions on retake', () => {
  const pool: BankQuestionRow[] = [];
  let id = 1;
  // 24 questions: 10 vocab, 10 grammar, 4 reading; 8 easy (1-2), 11 medium (3), 5 hard (4-5)
  for (let i = 0; i < 4; i++) pool.push(makeQuestion(id++, 'vocabulary', 1));
  for (let i = 0; i < 4; i++) pool.push(makeQuestion(id++, 'vocabulary', 3));
  for (let i = 0; i < 2; i++) pool.push(makeQuestion(id++, 'vocabulary', 4));

  for (let i = 0; i < 4; i++) pool.push(makeQuestion(id++, 'grammar', 2));
  for (let i = 0; i < 4; i++) pool.push(makeQuestion(id++, 'grammar', 3));
  for (let i = 0; i < 2; i++) pool.push(makeQuestion(id++, 'grammar', 4));

  for (let i = 0; i < 3; i++) pool.push(makeQuestion(id++, 'reading', 3));
  pool.push(makeQuestion(id++, 'reading', 5));

  const blueprint = {
    skills: { vocabulary: 4, grammar: 4, reading: 2 },
    difficulties: { easy: 3, medium: 5, hard: 2 },
  };

  const firstAttempt = selectQuestionsByBlueprint({ pool, questionCount: 10, blueprint });
  assert.equal(firstAttempt.length, 10);
  assert.equal(firstAttempt.filter((q) => q.skill === 'vocabulary').length, 4);
  assert.equal(firstAttempt.filter((q) => q.skill === 'grammar').length, 4);
  assert.equal(firstAttempt.filter((q) => q.skill === 'reading').length, 2);

  const seen = new Set(firstAttempt.map((q) => q.id));
  const retake = selectQuestionsByBlueprint({ pool, questionCount: 10, blueprint, previouslySeenIds: seen });
  assert.equal(retake.length, 10);
  const overlap = retake.filter((q) => seen.has(q.id)).length;
  assert.ok(overlap <= 2, `Expected retake to draw mostly unseen questions, but overlap was ${overlap}`);
});

test('evaluateItemFlags flags too_easy, too_hard, difficulty_mismatch and low_discrimination', () => {
  assert.deepEqual(evaluateItemFlags(2, 2, 100, null), []); // insufficient sample (<3)
  assert.ok(evaluateItemFlags(2, 10, 95, 0.3).includes('too_easy'));
  assert.ok(evaluateItemFlags(4, 10, 20, 0.3).includes('too_hard'));
  assert.ok(evaluateItemFlags(1, 10, 30, 0.2).includes('difficulty_mismatch'));
  assert.ok(evaluateItemFlags(5, 10, 90, 0.2).includes('difficulty_mismatch'));
  assert.ok(evaluateItemFlags(3, 10, 60, 0.05).includes('low_discrimination'));
});

test('buildSkillBreakdown aggregates accuracy by skill and topic', () => {
  const breakdown = buildSkillBreakdown([
    {
      question_id: 1, question_text: 'A', question_type: 'multiple_choice', skill: 'vocabulary',
      topic: 'Food', grammar_point: null, source_reference: null, cefr_level: 'A1', difficulty_level: 1, lesson_id: 1,
      options: [], submitted_answer: '1', submitted_label: 'a', correct_answer: 'a', is_correct: true, explanation: 'x',
    },
    {
      question_id: 2, question_text: 'B', question_type: 'multiple_choice', skill: 'vocabulary',
      topic: 'Food', grammar_point: null, source_reference: null, cefr_level: 'A1', difficulty_level: 2, lesson_id: 1,
      options: [], submitted_answer: '2', submitted_label: 'b', correct_answer: 'a', is_correct: false, explanation: 'x',
    },
  ]);
  assert.equal(breakdown.by_skill[0].key, 'vocabulary');
  assert.equal(breakdown.by_skill[0].accuracy_pct, 50);
  assert.equal(breakdown.by_topic[0].key, 'Food');
});

test('applyStageGating keeps Stage 2 lessons locked even when all Stage 1 lessons are completed', () => {
  const lessons = [
    { id: 1, stage_id: 1 },
    { id: 2, stage_id: 1 },
    { id: 3, stage_id: 2 },
    { id: 4, stage_id: 2 },
  ];
  const base = buildLessonStates([1, 2, 3, 4], new Set([1, 2]));
  assert.equal(base.get(3)?.status, 'unlocked', 'without stage gating, lesson 3 would unlock');

  const gated = applyStageGating(base, lessons, new Set([1]));
  assert.equal(gated.get(1)?.status, 'completed');
  assert.equal(gated.get(2)?.status, 'completed');
  assert.equal(gated.get(3)?.status, 'locked', 'Stage 2 stays locked until Stage 1 test is passed');
  assert.equal(gated.get(4)?.status, 'locked');
});
