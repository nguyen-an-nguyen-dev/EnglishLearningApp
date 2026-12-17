import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { inTransaction, pool } from '../../db/pool';
import { normalizeSqlInteger } from '../../db/sql';
import type { AnswerRow } from '../learning/learning.types';
import type {
  BankQuestionRow,
  StageTestAttemptRow,
  StageTestRow,
} from '../stage-tests/stage-tests.types';
import {
  difficultyLegacyFromLevel,
  type BankQuestionInput,
  type StageTestCreateInput,
  type StageTestPatchInput,
} from './admin.stage-tests.validation';

export interface ListStageTestsFilter {
  stageId?: number;
  status?: 'all' | 'published' | 'draft' | 'archived';
  search?: string;
  page: number;
  pageSize: number;
}

export async function listStageTests(filter: ListStageTestsFilter): Promise<{
  rows: StageTestRow[];
  total: number;
}> {
  const where: string[] = [];
  const params: Array<string | number | null> = [];

  if (filter.stageId) {
    where.push('st.stage_id = ?');
    params.push(filter.stageId);
  }
  if (filter.status === 'published') {
    where.push('st.is_published = 1 AND st.archived_at IS NULL');
  } else if (filter.status === 'draft') {
    where.push('st.is_published = 0 AND st.archived_at IS NULL');
  } else if (filter.status === 'archived') {
    where.push('st.archived_at IS NOT NULL');
  } else {
    where.push('st.archived_at IS NULL');
  }
  if (filter.search) {
    where.push('(st.title LIKE ? OR st.description LIKE ? OR s.title LIKE ?)');
    const like = `%${filter.search}%`;
    params.push(like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pageSize = Math.min(100, normalizeSqlInteger(filter.pageSize, 20, 1));
  const maxPage = Math.floor(Number.MAX_SAFE_INTEGER / pageSize);
  const page = Math.min(normalizeSqlInteger(filter.page, 1, 1), maxPage);
  const offset = (page - 1) * pageSize;

  const [[countRow]] = await pool.execute<Array<RowDataPacket & { total: number }>>(
    `SELECT COUNT(*) AS total
     FROM stage_tests st
     JOIN stages s ON s.id = st.stage_id
     ${whereSql}`,
    params,
  );

  const [rows] = await pool.execute<StageTestRow[]>(
    `SELECT st.*,
            s.code AS stage_code,
            s.title AS stage_title,
            s.cefr_level AS stage_cefr_level,
            (
              CASE
                WHEN EXISTS (SELECT 1 FROM stage_test_questions stq WHERE stq.stage_test_id = st.id)
                THEN (SELECT COUNT(*) FROM stage_test_questions stq JOIN questions q ON q.id = stq.question_id WHERE stq.stage_test_id = st.id AND q.archived_at IS NULL)
                ELSE (SELECT COUNT(*) FROM questions q WHERE q.stage_id = st.stage_id AND q.is_for_final_test = 1 AND q.archived_at IS NULL)
              END
            ) AS pool_count,
            (SELECT COUNT(*) FROM stage_test_attempts sta WHERE sta.stage_test_id = st.id AND sta.status <> 'in_progress') AS attempt_count
     FROM stage_tests st
     JOIN stages s ON s.id = st.stage_id
     ${whereSql}
     ORDER BY s.sort_order ASC, st.is_published DESC, st.id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    params,
  );

  return { rows, total: Number(countRow?.total ?? 0) };
}

export async function getStageTestRow(testId: number): Promise<StageTestRow | undefined> {
  const [rows] = await pool.execute<StageTestRow[]>(
    `SELECT st.*,
            s.code AS stage_code,
            s.title AS stage_title,
            s.cefr_level AS stage_cefr_level,
            (SELECT COUNT(*) FROM stage_test_attempts sta WHERE sta.stage_test_id = st.id AND sta.status <> 'in_progress') AS attempt_count
     FROM stage_tests st
     JOIN stages s ON s.id = st.stage_id
     WHERE st.id = ?
     LIMIT 1`,
    [testId],
  );
  return rows[0];
}

export async function createStageTest(input: StageTestCreateInput): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO stage_tests
       (stage_id, title, description, pass_score, min_lesson_completion_pct, time_limit_minutes,
        question_count, shuffle_questions, shuffle_options, retake_cooldown_minutes, blueprint_json, is_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      input.stageId,
      input.title,
      input.description,
      input.passScore,
      input.minLessonCompletionPct,
      input.timeLimitMinutes,
      input.questionCount,
      input.shuffleQuestions ? 1 : 0,
      input.shuffleOptions ? 1 : 0,
      input.retakeCooldownMinutes,
      JSON.stringify(input.blueprint),
    ],
  );
  return result.insertId;
}

export async function updateStageTest(testId: number, patch: StageTestPatchInput): Promise<void> {
  const sets: string[] = [];
  const params: Array<string | number | null> = [];
  if (patch.title !== undefined) { sets.push('title = ?'); params.push(patch.title); }
  if (patch.description !== undefined) { sets.push('description = ?'); params.push(patch.description); }
  if (patch.passScore !== undefined) { sets.push('pass_score = ?'); params.push(patch.passScore); }
  if (patch.minLessonCompletionPct !== undefined) { sets.push('min_lesson_completion_pct = ?'); params.push(patch.minLessonCompletionPct); }
  if (patch.timeLimitMinutes !== undefined) { sets.push('time_limit_minutes = ?'); params.push(patch.timeLimitMinutes); }
  if (patch.questionCount !== undefined) { sets.push('question_count = ?'); params.push(patch.questionCount); }
  if (patch.shuffleQuestions !== undefined) { sets.push('shuffle_questions = ?'); params.push(patch.shuffleQuestions ? 1 : 0); }
  if (patch.shuffleOptions !== undefined) { sets.push('shuffle_options = ?'); params.push(patch.shuffleOptions ? 1 : 0); }
  if (patch.retakeCooldownMinutes !== undefined) { sets.push('retake_cooldown_minutes = ?'); params.push(patch.retakeCooldownMinutes); }
  if (patch.blueprint !== undefined) { sets.push('blueprint_json = ?'); params.push(JSON.stringify(patch.blueprint)); }
  if (sets.length === 0) return;
  params.push(testId);
  await pool.execute(`UPDATE stage_tests SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function setStageTestPublished(testId: number, published: boolean): Promise<void> {
  await pool.execute(
    `UPDATE stage_tests SET is_published = ?, archived_at = IF(? = 1, NULL, archived_at) WHERE id = ?`,
    [published ? 1 : 0, published ? 1 : 0, testId],
  );
}

export async function countTestAttempts(testId: number): Promise<number> {
  const [[row]] = await pool.execute<Array<RowDataPacket & { cnt: number }>>(
    'SELECT COUNT(*) AS cnt FROM stage_test_attempts WHERE stage_test_id = ?',
    [testId],
  );
  return Number(row?.cnt ?? 0);
}

export async function archiveStageTest(testId: number): Promise<void> {
  await pool.execute(
    'UPDATE stage_tests SET archived_at = NOW(), is_published = 0 WHERE id = ?',
    [testId],
  );
}

export async function deleteStageTestHard(testId: number): Promise<void> {
  await pool.execute('DELETE FROM stage_tests WHERE id = ?', [testId]);
}

export async function getLinkedQuestionIds(testId: number): Promise<number[]> {
  const [rows] = await pool.execute<Array<RowDataPacket & { question_id: number }>>(
    'SELECT question_id FROM stage_test_questions WHERE stage_test_id = ? ORDER BY sort_order ASC, question_id ASC',
    [testId],
  );
  return rows.map((r) => Number(r.question_id));
}

export async function replaceTestQuestions(testId: number, questionIds: number[]): Promise<void> {
  await inTransaction(async (conn) => {
    await conn.execute('DELETE FROM stage_test_questions WHERE stage_test_id = ?', [testId]);
    for (const [idx, qid] of questionIds.entries()) {
      await conn.execute(
        'INSERT INTO stage_test_questions (stage_test_id, question_id, sort_order) VALUES (?, ?, ?)',
        [testId, qid, idx + 1],
      );
    }
  });
}

export async function duplicateStageTest(source: StageTestRow, linkedQuestionIds: number[]): Promise<number> {
  return inTransaction(async (conn) => {
    const newTitle = `${source.title} (Copy)`.slice(0, 160);
    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO stage_tests
         (stage_id, title, description, pass_score, min_lesson_completion_pct, time_limit_minutes,
          question_count, shuffle_questions, shuffle_options, retake_cooldown_minutes, blueprint_json, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        source.stage_id,
        newTitle,
        source.description,
        source.pass_score,
        source.min_lesson_completion_pct,
        source.time_limit_minutes,
        source.question_count,
        source.shuffle_questions ? 1 : 0,
        source.shuffle_options ? 1 : 0,
        source.retake_cooldown_minutes,
        typeof source.blueprint_json === 'string' ? source.blueprint_json : JSON.stringify(source.blueprint_json),
      ],
    );
    const newId = res.insertId;
    for (const [idx, qid] of linkedQuestionIds.entries()) {
      await conn.execute(
        'INSERT INTO stage_test_questions (stage_test_id, question_id, sort_order) VALUES (?, ?, ?)',
        [newId, qid, idx + 1],
      );
    }
    return newId;
  });
}

export async function listSubmittedAttemptsForTest(testId: number): Promise<StageTestAttemptRow[]> {
  const [rows] = await pool.execute<StageTestAttemptRow[]>(
    `SELECT * FROM stage_test_attempts WHERE stage_test_id = ? AND status <> 'in_progress' ORDER BY id DESC`,
    [testId],
  );
  return rows;
}

export interface QuestionBankFilter {
  stageId: number;
  skill?: string;
  difficultyLevel?: number;
  isForFinalTest?: boolean;
  search?: string;
  includeArchived?: boolean;
}

export async function listStageQuestionBank(filter: QuestionBankFilter): Promise<{
  questions: BankQuestionRow[];
  answers: AnswerRow[];
}> {
  const where: string[] = ['q.stage_id = ?'];
  const params: Array<string | number | null> = [filter.stageId];

  if (!filter.includeArchived) where.push('q.archived_at IS NULL');
  if (filter.skill) { where.push('q.skill = ?'); params.push(filter.skill); }
  if (filter.difficultyLevel) { where.push('q.difficulty_level = ?'); params.push(filter.difficultyLevel); }
  if (filter.isForFinalTest !== undefined) {
    where.push('q.is_for_final_test = ?');
    params.push(filter.isForFinalTest ? 1 : 0);
  }
  if (filter.search) {
    where.push('(q.question_text LIKE ? OR q.topic LIKE ? OR q.grammar_point LIKE ? OR q.explanation LIKE ?)');
    const like = `%${filter.search}%`;
    params.push(like, like, like, like);
  }

  const [questions] = await pool.execute<BankQuestionRow[]>(
    `SELECT q.* FROM questions q
     WHERE ${where.join(' AND ')}
     ORDER BY q.is_for_final_test DESC, q.difficulty_level ASC, q.id ASC`,
    params,
  );
  if (questions.length === 0) return { questions: [], answers: [] };
  const ids = questions.map((q) => Number(q.id));
  const placeholders = ids.map(() => '?').join(', ');
  const [answers] = await pool.execute<AnswerRow[]>(
    `SELECT id, question_id, answer_text, is_correct, sort_order
     FROM answers WHERE question_id IN (${placeholders}) ORDER BY question_id ASC, sort_order ASC`,
    ids,
  );
  return { questions, answers };
}

export async function getBankQuestionById(questionId: number): Promise<BankQuestionRow | undefined> {
  const [rows] = await pool.execute<BankQuestionRow[]>(
    'SELECT * FROM questions WHERE id = ? LIMIT 1',
    [questionId],
  );
  return rows[0];
}

export async function insertBankQuestion(stageId: number, input: BankQuestionInput): Promise<number> {
  return inTransaction(async (conn) => {
    let sortOrder = 1;
    if (input.lessonId) {
      const [[row]] = await conn.execute<Array<RowDataPacket & { max_order: number | null }>>(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM questions WHERE lesson_id = ?',
        [input.lessonId],
      );
      sortOrder = Number(row?.max_order ?? 0) + 1;
    } else {
      const [[row]] = await conn.execute<Array<RowDataPacket & { max_order: number | null }>>(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM questions WHERE stage_id = ? AND lesson_id IS NULL',
        [stageId],
      );
      sortOrder = Math.min(255, Number(row?.max_order ?? 0) + 1);
    }

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO questions
         (stage_id, lesson_id, question_text, question_type, explanation, audio_url, word_bank,
          difficulty, cefr_level, skill, topic, grammar_point, difficulty_level, cognitive_level,
          source_reference, is_for_final_test, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stageId,
        input.lessonId,
        input.questionText,
        input.questionType,
        input.explanation,
        input.audioUrl,
        input.wordBank.length > 0 ? JSON.stringify(input.wordBank) : null,
        difficultyLegacyFromLevel(input.difficultyLevel),
        input.cefrLevel,
        input.skill,
        input.topic,
        input.grammarPoint,
        input.difficultyLevel,
        input.cognitiveLevel,
        input.sourceReference,
        input.isForFinalTest ? 1 : 0,
        sortOrder,
      ],
    );
    const questionId = res.insertId;
    for (const [idx, ans] of input.answers.entries()) {
      await conn.execute(
        'INSERT INTO answers (question_id, answer_text, is_correct, sort_order) VALUES (?, ?, ?, ?)',
        [questionId, ans.answerText, ans.isCorrect ? 1 : 0, idx + 1],
      );
    }
    return questionId;
  });
}

export async function updateBankQuestion(questionId: number, input: BankQuestionInput): Promise<void> {
  await inTransaction(async (conn) => {
    await conn.execute(
      `UPDATE questions
       SET lesson_id = ?, question_text = ?, question_type = ?, explanation = ?, audio_url = ?,
           word_bank = ?, difficulty = ?, cefr_level = ?, skill = ?, topic = ?, grammar_point = ?,
           difficulty_level = ?, cognitive_level = ?, source_reference = ?, is_for_final_test = ?
       WHERE id = ?`,
      [
        input.lessonId,
        input.questionText,
        input.questionType,
        input.explanation,
        input.audioUrl,
        input.wordBank.length > 0 ? JSON.stringify(input.wordBank) : null,
        difficultyLegacyFromLevel(input.difficultyLevel),
        input.cefrLevel,
        input.skill,
        input.topic,
        input.grammarPoint,
        input.difficultyLevel,
        input.cognitiveLevel,
        input.sourceReference,
        input.isForFinalTest ? 1 : 0,
        questionId,
      ],
    );
    await conn.execute('DELETE FROM answers WHERE question_id = ?', [questionId]);
    for (const [idx, ans] of input.answers.entries()) {
      await conn.execute(
        'INSERT INTO answers (question_id, answer_text, is_correct, sort_order) VALUES (?, ?, ?, ?)',
        [questionId, ans.answerText, ans.isCorrect ? 1 : 0, idx + 1],
      );
    }
  });
}

export async function isQuestionUsedInAttempts(questionId: number): Promise<boolean> {
  const [[lessonUse]] = await pool.execute<Array<RowDataPacket & { cnt: number }>>(
    'SELECT COUNT(*) AS cnt FROM learning_answer_attempts WHERE question_id = ?',
    [questionId],
  );
  if (Number(lessonUse?.cnt ?? 0) > 0) return true;
  const [[testUse]] = await pool.execute<Array<RowDataPacket & { cnt: number }>>(
    'SELECT COUNT(*) AS cnt FROM stage_test_attempts WHERE JSON_CONTAINS(question_ids_json, CAST(? AS JSON))',
    [String(questionId)],
  );
  return Number(testUse?.cnt ?? 0) > 0;
}

export async function archiveBankQuestion(questionId: number): Promise<void> {
  await pool.execute('UPDATE questions SET archived_at = NOW(), is_for_final_test = 0 WHERE id = ?', [questionId]);
}

export async function deleteBankQuestionHard(questionId: number): Promise<void> {
  await pool.execute('DELETE FROM questions WHERE id = ?', [questionId]);
}
