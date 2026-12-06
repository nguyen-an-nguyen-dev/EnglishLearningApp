import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db/pool';
import { awardEligibleBadges } from '../badges/badges.repository';
import type { Badge } from '../badges/badges.types';
import {
  bumpStandingCounter,
  grantInTx,
  recordActivityInTx,
} from '../gamification/gamification.repository';
import { levelForXp } from '../gamification/gamification.levels';
import { REWARDS } from '../gamification/gamification.rewards';
import type { LedgerEntry } from '../gamification/gamification.types';
import { HttpError } from '../../middleware/error-handler';
import { playableLesson } from './lesson-visibility';
import type {
  AnswerRow,
  LessonRow,
  ProgressRow,
  QuestionRow,
  StageRow,
} from './learning.types';

const lessonSelect = `l.id, l.stage_id, l.code, l.title, l.topic, l.sort_order,
  (SELECT COUNT(*) FROM questions q WHERE q.lesson_id = l.id) AS question_count`;

export async function getAllStages(): Promise<StageRow[]> {
  const [rows] = await pool.execute<StageRow[]>(
    `SELECT s.id, s.code, s.title, s.description, s.cefr_level, s.can_do_vi, s.can_do_en,
            s.theme_key, s.accent_color, s.sort_order,
            (SELECT COUNT(*) FROM lessons l WHERE l.stage_id = s.id AND ${playableLesson}) AS lesson_count,
            (SELECT COUNT(*) FROM questions q JOIN lessons l ON l.id = q.lesson_id WHERE l.stage_id = s.id AND q.archived_at IS NULL) AS question_count
     FROM stages s
     ORDER BY s.sort_order ASC, s.id ASC`,
  );
  return rows;
}

export async function getStageById(stageId: number): Promise<StageRow | undefined> {
  const [rows] = await pool.execute<StageRow[]>(
    `SELECT s.id, s.code, s.title, s.description, s.cefr_level, s.can_do_vi, s.can_do_en,
            s.theme_key, s.accent_color, s.sort_order,
            (SELECT COUNT(*) FROM lessons l WHERE l.stage_id = s.id AND ${playableLesson}) AS lesson_count,
            (SELECT COUNT(*) FROM questions q JOIN lessons l ON l.id = q.lesson_id WHERE l.stage_id = s.id AND q.archived_at IS NULL) AS question_count
     FROM stages s
     WHERE s.id = ? LIMIT 1`,
    [stageId],
  );
  return rows[0];
}

export async function getPlayableLessons(stageId?: number): Promise<LessonRow[]> {
  const [rows] = await pool.execute<LessonRow[]>(
    `SELECT ${lessonSelect} FROM lessons l JOIN stages s ON s.id = l.stage_id
     WHERE ${playableLesson} ${stageId === undefined ? '' : 'AND l.stage_id = ?'}
     ORDER BY s.sort_order, s.id, l.sort_order, l.id`,
    stageId === undefined ? [] : [stageId],
  );
  return rows;
}

/**
 * Every lesson id in curriculum order (stage sort order, then lesson sort order).
 * The learner's frontier is measured against this list, not against a single
 * stage, so adding a lesson to an old stage cannot move the road backwards.
 */
export async function getOrderedLessonIds(): Promise<number[]> {
  interface Row extends RowDataPacket {
    id: number;
  }
  const [rows] = await pool.execute<Row[]>(
    `SELECT l.id
     FROM lessons l
     JOIN stages s ON s.id = l.stage_id
     WHERE ${playableLesson}
     ORDER BY s.sort_order, s.id, l.sort_order, l.id`,
  );
  return rows.map((row) => Number(row.id));
}

export async function getLessonById(lessonId: number): Promise<LessonRow | undefined> {
  const [rows] = await pool.execute<LessonRow[]>(
    `SELECT ${lessonSelect} FROM lessons l WHERE l.id = ? AND ${playableLesson} LIMIT 1`,
    [lessonId],
  );
  return rows[0];
}

export async function getQuestionsByLesson(lessonId: number): Promise<QuestionRow[]> {
  const [rows] = await pool.execute<QuestionRow[]>(
    `SELECT id, lesson_id, question_text, question_type, explanation, audio_url, word_bank, difficulty, sort_order
     FROM questions
     WHERE lesson_id = ? AND archived_at IS NULL
     ORDER BY difficulty_level ASC, sort_order ASC`,
    [lessonId],
  );
  return rows;
}

export async function getAnswersByQuestions(questionIds: number[]): Promise<AnswerRow[]> {
  if (questionIds.length === 0) return [];
  const placeholders = questionIds.map(() => '?').join(', ');
  const [rows] = await pool.execute<AnswerRow[]>(
    `SELECT id, question_id, answer_text, is_correct, sort_order
     FROM answers WHERE question_id IN (${placeholders}) ORDER BY question_id, sort_order ASC`,
    questionIds,
  );
  return rows;
}

export async function recordAnswerAttempt(
  userId: number,
  questionId: number,
  answer: string,
  isCorrect: boolean,
  responseTimeMs: number | null = null,
): Promise<void> {
  await pool.execute(
    `INSERT INTO learning_answer_attempts
       (user_id, question_id, submitted_answer, is_correct, response_time_ms)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, questionId, answer, isCorrect, responseTimeMs],
  );
}

export async function getUserProgress(userId: number): Promise<ProgressRow[]> {
  const [rows] = await pool.execute<ProgressRow[]>(
    `SELECT id, user_id, lesson_id, status, score, started_at, completed_at, updated_at, attempts
     FROM progress WHERE user_id = ?`,
    [userId],
  );
  return rows;
}

export interface CompletionData {
  correctAnswers: number;
  totalQuestions: number;
  score: number;
  xpEarned: number;
  rcEarned: number;
  isFirstCompletion: boolean;
  badgesAwarded: Badge[];
  practiceSeconds: number | null;
  stageCompleted: boolean;
  stageReward: { rc: number; xp: number } | null;
  levelBefore: number;
  levelAfter: number;
}

export async function completeLesson(
  userId: number,
  lessonId: number,
  correctAnswers: number,
  totalQuestions: number,
  score: number,
  practiceSeconds: number | null = null,
): Promise<CompletionData> {
  const connection: PoolConnection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Serialize a user's completions so XP and badge milestones cannot race.
    interface UserXpRow extends RowDataPacket {
      xp: number;
    }
    const [userRows] = await connection.execute<UserXpRow[]>(
      'SELECT xp FROM users WHERE id = ? FOR UPDATE',
      [userId],
    );
    if (!userRows[0]) throw new Error('User not found while completing lesson.');
    const levelBefore = levelForXp(Number(userRows[0].xp));

    const [[lesson]] = await connection.execute<Array<RowDataPacket & { stage_id: number }>>(
      `SELECT l.stage_id FROM lessons l WHERE l.id = ? AND ${playableLesson} FOR UPDATE`,
      [lessonId],
    );
    if (!lesson) throw new HttpError(404, 'Lesson not found.');
    const stageId = Number(lesson.stage_id);

    const [progressRows] = await connection.execute<ProgressRow[]>(
      `SELECT id, status, attempts FROM progress WHERE user_id = ? AND lesson_id = ? LIMIT 1 FOR UPDATE`,
      [userId, lessonId],
    );
    const existing = progressRows[0];
    const isFirstCompletion = !existing || existing.status !== 'completed';
    const attemptNumber = Number(existing?.attempts ?? 0) + 1;

    const now = new Date();

    if (existing) {
      await connection.execute(
        `UPDATE progress
         SET status = 'completed', score = ?, completed_at = ?, updated_at = ?,
             practice_seconds = COALESCE(?, practice_seconds),
             attempts = attempts + 1
         WHERE user_id = ? AND lesson_id = ?`,
        [score, now, now, practiceSeconds, userId, lessonId],
      );
    } else {
      await connection.execute<ResultSetHeader>(
        `INSERT INTO progress (user_id, lesson_id, status, score, started_at, completed_at, updated_at, practice_seconds, attempts)
         VALUES (?, ?, 'completed', ?, ?, ?, ?, ?, 1)`,
        [userId, lessonId, score, now, now, now, practiceSeconds],
      );
    }

    // 2. The first completion pays the full lesson reward. A replay pays half
    //    XP only, keyed by lesson + attempt; RC, RP and the stage bonus stay
    //    one-time. Every currency still goes through the ledger.
    const lessonRewards: LedgerEntry[] = isFirstCompletion
      ? [
          { currency: 'xp', amount: REWARDS.lessonXp, sourceType: 'lesson', sourceId: String(lessonId) },
          { currency: 'rc', amount: REWARDS.lessonRc, sourceType: 'lesson', sourceId: String(lessonId) },
          { currency: 'rp', amount: REWARDS.rpLesson, sourceType: 'lesson', sourceId: String(lessonId) },
        ]
      : [
          {
            currency: 'xp',
            amount: REWARDS.lessonReplayXp,
            sourceType: 'lesson_replay',
            sourceId: `${lessonId}:${attemptNumber}`,
          },
        ];

    // 3. Stage completion is decided inside the transaction: the previous
    //    out-of-transaction check could see a stale, half-committed stage.
    const [stageProgress] = await connection.execute<Array<RowDataPacket & {
      total: number; done: number;
    }>>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(p.status = 'completed' AND p.score = 100), 0) AS done
       FROM lessons l
       LEFT JOIN progress p ON p.lesson_id = l.id AND p.user_id = ?
       WHERE l.stage_id = ? AND ${playableLesson}`,
      [userId, stageId],
    );
    const stageTotal = Number(stageProgress[0]?.total ?? 0);
    const stageDone = Number(stageProgress[0]?.done ?? 0);
    const stageCompleted = stageTotal > 0 && stageDone === stageTotal;

    const stageRewards: LedgerEntry[] = stageCompleted
      ? [
          { currency: 'rc', amount: REWARDS.stageRc, sourceType: 'stage', sourceId: String(stageId) },
          { currency: 'xp', amount: REWARDS.stageXp, sourceType: 'stage', sourceId: String(stageId) },
        ]
      : [];

    const outcome = await grantInTx(connection, userId, [...lessonRewards, ...stageRewards]);

    if (isFirstCompletion) {
      await recordActivityInTx(connection, userId, 'lesson', String(lessonId));
      await recordActivityInTx(connection, userId, 'answers', null, totalQuestions);
      await bumpStandingCounter(connection, userId, 'lessons');
    }

    interface CompletedCountRow extends RowDataPacket {
      completed_count: number;
    }
    const [completedRows] = await connection.execute<CompletedCountRow[]>(
      `SELECT COUNT(*) AS completed_count
       FROM progress WHERE user_id = ? AND status = 'completed' AND score = 100`,
      [userId],
    );
    const totalXp = Number(userRows[0].xp) + outcome.xpEarned;
    const badgesAwarded = await awardEligibleBadges(
      connection,
      userId,
      Number(completedRows[0]?.completed_count ?? 0),
      totalXp,
    );

    // A new badge pays a small RC bonus, keyed by badge code so it is paid once.
    if (badgesAwarded.length > 0) {
      await grantInTx(
        connection,
        userId,
        badgesAwarded.map((badge) => ({
          currency: 'rc' as const,
          amount: REWARDS.badgeRc,
          sourceType: 'badge',
          sourceId: badge.code,
        })),
      );
    }

    await connection.commit();

    const stageRewardPaid = stageRewards.length > 0
      && outcome.granted.some((entry) => entry.sourceType === 'stage');

    return {
      correctAnswers,
      totalQuestions,
      score,
      xpEarned: outcome.xpEarned,
      rcEarned: outcome.rcEarned,
      isFirstCompletion,
      badgesAwarded,
      practiceSeconds,
      stageCompleted: stageRewardPaid,
      stageReward: stageRewardPaid ? { rc: REWARDS.stageRc, xp: REWARDS.stageXp } : null,
      levelBefore,
      levelAfter: levelForXp(totalXp),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
