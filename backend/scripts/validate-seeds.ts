import 'dotenv/config';
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../src/db/pool';
import { allocateQuotas, difficultyBucket, parseBlueprint } from '../src/modules/stage-tests/stage-tests.blueprint';

interface Issue {
  severity: 'error' | 'warn';
  scope: string;
  message: string;
}

const BANNED_DISTRACTOR_RE = /\b(all of the above|none of the above|both a and b|tất cả các đáp án trên)\b/i;

async function main(): Promise<void> {
  const issues: Issue[] = [];
  const err = (scope: string, message: string) => issues.push({ severity: 'error', scope, message });
  const warn = (scope: string, message: string) => issues.push({ severity: 'warn', scope, message });

  try {
    // 1. Validate stages have CEFR & Can-do descriptors
    const [stages] = await pool.execute<Array<RowDataPacket & {
      id: number; code: string; title: string; cefr_level: string; can_do_vi: string | null; can_do_en: string | null;
    }>>('SELECT id, code, title, cefr_level, can_do_vi, can_do_en FROM stages ORDER BY sort_order ASC');

    if (stages.length === 0) err('stages', 'No stages found in database.');
    const stageCefr = new Map<number, string>();
    for (const s of stages) {
      stageCefr.set(Number(s.id), s.cefr_level);
      if (!s.cefr_level) err(`stage:${s.code}`, 'Missing cefr_level.');
      if (!s.can_do_vi || !s.can_do_en) err(`stage:${s.code}`, 'Missing CEFR Can-Do descriptors (can_do_vi / can_do_en).');
    }

    // 2. Validate all active questions (metadata, single correct answer, cross-stage consistency, duplicates)
    const [questions] = await pool.execute<Array<RowDataPacket & {
      id: number;
      stage_id: number | null;
      lesson_id: number | null;
      lesson_stage_id: number | null;
      question_text: string;
      question_type: string;
      explanation: string | null;
      cefr_level: string | null;
      skill: string | null;
      difficulty_level: number | null;
      cognitive_level: string | null;
      source_reference: string | null;
      is_for_final_test: number;
    }>>(
      `SELECT q.id, q.stage_id, q.lesson_id, l.stage_id AS lesson_stage_id,
              q.question_text, q.question_type, q.explanation, q.cefr_level, q.skill,
              q.difficulty_level, q.cognitive_level, q.source_reference, q.is_for_final_test
       FROM questions q
       LEFT JOIN lessons l ON l.id = q.lesson_id
       WHERE q.archived_at IS NULL`,
    );

    const [answers] = await pool.execute<Array<RowDataPacket & {
      id: number; question_id: number; answer_text: string; is_correct: number; sort_order: number;
    }>>('SELECT id, question_id, answer_text, is_correct, sort_order FROM answers ORDER BY question_id, sort_order');

    const answersByQ = new Map<number, typeof answers>();
    for (const a of answers) {
      const qid = Number(a.question_id);
      const list = answersByQ.get(qid) ?? [];
      list.push(a);
      answersByQ.set(qid, list);
    }

    const seenFinalTexts = new Map<string, number>();
    const answerPosCount = new Map<number, number>([[1, 0], [2, 0], [3, 0], [4, 0]]);

    for (const q of questions) {
      const qid = Number(q.id);
      const scope = `question#${qid}`;
      if (!q.stage_id) err(scope, 'Missing stage_id.');
      if (q.lesson_id && q.lesson_stage_id && Number(q.stage_id) !== Number(q.lesson_stage_id)) {
        err(scope, `stage_id (${q.stage_id}) does not match lesson.stage_id (${q.lesson_stage_id}).`);
      }
      if (q.stage_id && stageCefr.get(Number(q.stage_id)) !== q.cefr_level) {
        err(scope, `cefr_level (${q.cefr_level}) does not match stage CEFR (${stageCefr.get(Number(q.stage_id))}).`);
      }
      if (!q.explanation || !q.explanation.trim()) err(scope, 'Missing explanation.');
      if (!q.skill) err(scope, 'Missing skill.');
      if (!q.difficulty_level || q.difficulty_level < 1 || q.difficulty_level > 5) {
        err(scope, `Invalid difficulty_level (${q.difficulty_level}); must be 1..5.`);
      }
      if (!q.cognitive_level) err(scope, 'Missing cognitive_level (Bloom).');
      if (!q.source_reference || !q.source_reference.trim()) err(scope, 'Missing source_reference.');

      const qAns = answersByQ.get(qid) ?? [];
      const correct = qAns.filter((a) => a.is_correct === 1);
      if (correct.length !== 1) {
        err(scope, `Expected exactly 1 correct answer, found ${correct.length}.`);
      }

      if (q.is_for_final_test === 1) {
        const normKey = `${q.stage_id}::${q.question_text.trim().toLowerCase()}`;
        if (seenFinalTexts.has(normKey)) {
          err(scope, `Duplicate final-test question text (same as question#${seenFinalTexts.get(normKey)}).`);
        } else {
          seenFinalTexts.set(normKey, qid);
        }

        for (const a of qAns) {
          if (BANNED_DISTRACTOR_RE.test(a.answer_text)) {
            err(scope, `Banned distractor phrase detected: "${a.answer_text}".`);
          }
        }
        if (correct[0] && qAns.length === 4) {
          const pos = Number(correct[0].sort_order);
          if (answerPosCount.has(pos)) answerPosCount.set(pos, (answerPosCount.get(pos) ?? 0) + 1);
        }
      }
    }

    // 3. Validate published Stage Gate Tests: 1 per stage, strict stage pool, >= 2x question_count, blueprint coverage
    const [tests] = await pool.execute<Array<RowDataPacket & {
      id: number; stage_id: number; title: string; question_count: number; pass_score: number; blueprint_json: string | null; is_published: number;
    }>>('SELECT id, stage_id, title, question_count, pass_score, blueprint_json, is_published FROM stage_tests WHERE archived_at IS NULL');

    for (const s of stages) {
      const sid = Number(s.id);
      const published = tests.filter((t) => Number(t.stage_id) === sid && t.is_published === 1);
      if (published.length === 0) {
        err(`stage:${s.code}`, 'No published Stage Gate Test found.');
        continue;
      }
      const t = published[0];
      const [poolRows] = await pool.execute<Array<RowDataPacket & {
        id: number; stage_id: number; skill: string; difficulty_level: number;
      }>>(
        `SELECT q.id, q.stage_id, q.skill, q.difficulty_level
         FROM stage_test_questions stq
         JOIN questions q ON q.id = stq.question_id
         WHERE stq.stage_test_id = ? AND q.archived_at IS NULL`,
        [t.id],
      );

      for (const pq of poolRows) {
        if (Number(pq.stage_id) !== sid) {
          err(`test#${t.id}`, `Cross-stage question #${pq.id} (stage ${pq.stage_id}) linked to stage ${sid} test.`);
        }
      }

      const minBank = Number(t.question_count) * 2;
      if (poolRows.length < minBank) {
        err(`test#${t.id}`, `Final-test bank has ${poolRows.length} questions; recommended minimum is ${minBank} (>= 2x question_count).`);
      }

      const blueprint = parseBlueprint(t.blueprint_json);
      const skillQuotas = allocateQuotas(
        Object.fromEntries(Object.entries(blueprint.skills).map(([k, v]) => [k, Number(v ?? 0)])),
        Number(t.question_count),
      );
      for (const [skill, needed] of Object.entries(skillQuotas)) {
        const have = poolRows.filter((q) => q.skill === skill).length;
        if (have < needed * 2) {
          warn(`test#${t.id}`, `Skill "${skill}" has ${have} bank items (blueprint needs ${needed}/attempt; 2x=${needed * 2}).`);
        }
        if (have < needed) {
          err(`test#${t.id}`, `Skill "${skill}" has only ${have} items, below blueprint requirement (${needed}).`);
        }
      }

      const diffQuotas = allocateQuotas(blueprint.difficulties, Number(t.question_count));
      for (const [bucket, needed] of Object.entries(diffQuotas)) {
        const have = poolRows.filter((q) => difficultyBucket(Number(q.difficulty_level)) === bucket).length;
        if (have < needed) {
          err(`test#${t.id}`, `Difficulty "${bucket}" has only ${have} items, below blueprint requirement (${needed}).`);
        }
      }
    }

    // 4. Print report
    const errors = issues.filter((i) => i.severity === 'error');
    const warns = issues.filter((i) => i.severity === 'warn');

    console.log('=== SEED & CONTENT VALIDATION SUMMARY ===');
    console.log(`Stages checked:             ${stages.length}`);
    console.log(`Active questions checked:   ${questions.length}`);
    console.log(`Final-test bank questions:  ${questions.filter((q) => q.is_for_final_test === 1).length}`);
    console.log(`Published stage tests:      ${tests.filter((t) => t.is_published === 1).length}`);
    console.log(
      `Correct-option distribution (A/B/C/D): ` +
      `A=${answerPosCount.get(1)}, B=${answerPosCount.get(2)}, C=${answerPosCount.get(3)}, D=${answerPosCount.get(4)}`,
    );
    console.log(`Errors: ${errors.length} | Warnings: ${warns.length}`);

    for (const item of issues) {
      console.log(`[${item.severity.toUpperCase()}] (${item.scope}) ${item.message}`);
    }

    if (errors.length > 0) {
      process.exitCode = 1;
    } else {
      console.log('PASS: All seed & CEFR content checks succeeded!');
    }
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
