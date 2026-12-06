import { HttpError } from '../../middleware/error-handler';
import {
  CEFR_LEVELS,
  COGNITIVE_LEVELS,
  DEFAULT_TEST_BLUEPRINT,
  QUESTION_SKILLS,
  type CefrLevel,
  type CognitiveLevel,
  type QuestionSkill,
  type TestBlueprint,
} from '../stage-tests/stage-tests.types';
import { CHOICE_QUESTION_TYPES, QUESTION_TYPES, type AdminQuestionType } from './admin.types';
import { normalizeWordBank, speakingAnswers } from './admin.validation';

function asObj(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function parseId(value: unknown, label: string): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, `Invalid ${label}.`);
  return n;
}

function intRange(raw: unknown, field: string, min: number, max: number, errors: string[]): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(`${field} must be an integer between ${min} and ${max}.`);
    return undefined;
  }
  return n;
}

function optBool(raw: unknown, field: string, errors: string[]): boolean | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === 'boolean') return raw;
  if (raw === 1 || raw === '1' || raw === 'true') return true;
  if (raw === 0 || raw === '0' || raw === 'false') return false;
  errors.push(`${field} must be a boolean.`);
  return undefined;
}

function parseBlueprintInput(raw: unknown, errors: string[]): TestBlueprint | undefined {
  if (raw === undefined || raw === null) return undefined;
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw) as unknown;
    } catch {
      errors.push('blueprint must be valid JSON.');
      return undefined;
    }
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    errors.push('blueprint must be an object.');
    return undefined;
  }
  const rec = obj as Record<string, unknown>;
  const rawSkills = asObj(rec.skills);
  const skills: Partial<Record<QuestionSkill, number>> = {};
  for (const s of QUESTION_SKILLS) {
    if (rawSkills[s] !== undefined && rawSkills[s] !== null && rawSkills[s] !== '') {
      const val = Number(rawSkills[s]);
      if (!Number.isInteger(val) || val < 0 || val > 100) {
        errors.push(`blueprint.skills.${s} must be an integer 0..100.`);
      } else if (val > 0) {
        skills[s] = val;
      }
    }
  }
  const rawDiff = asObj(rec.difficulties);
  const easy = intRange(rawDiff.easy ?? DEFAULT_TEST_BLUEPRINT.difficulties.easy, 'blueprint.difficulties.easy', 0, 100, errors) ?? 0;
  const medium = intRange(rawDiff.medium ?? DEFAULT_TEST_BLUEPRINT.difficulties.medium, 'blueprint.difficulties.medium', 0, 100, errors) ?? 0;
  const hard = intRange(rawDiff.hard ?? DEFAULT_TEST_BLUEPRINT.difficulties.hard, 'blueprint.difficulties.hard', 0, 100, errors) ?? 0;
  if (easy + medium + hard <= 0) {
    errors.push('blueprint.difficulties must have at least one positive weight.');
  }
  return {
    skills: Object.keys(skills).length > 0 ? skills : { ...DEFAULT_TEST_BLUEPRINT.skills },
    difficulties: { easy, medium, hard },
  };
}

export interface StageTestCreateInput {
  stageId: number;
  title: string;
  description: string | null;
  passScore: number;
  minLessonCompletionPct: number;
  timeLimitMinutes: number;
  questionCount: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  retakeCooldownMinutes: number;
  blueprint: TestBlueprint;
}

export type StageTestPatchInput = Partial<Omit<StageTestCreateInput, 'stageId'>>;

export function parseStageTestCreate(value: unknown): StageTestCreateInput {
  const body = asObj(value);
  const errors: string[] = [];
  const stageId = intRange(body.stage_id ?? body.stageId, 'stage_id', 1, 1_000_000, errors);
  if (stageId === undefined) errors.push('stage_id is required.');

  const titleRaw = typeof body.title === 'string' ? body.title.trim() : '';
  if (!titleRaw) errors.push('title is required.');
  else if (titleRaw.length > 160) errors.push('title must be at most 160 characters.');

  const descRaw = body.description === undefined || body.description === null
    ? null
    : typeof body.description === 'string'
      ? body.description.trim() || null
      : (errors.push('description must be a string.'), null);
  if (descRaw && descRaw.length > 600) errors.push('description must be at most 600 characters.');

  const passScore = intRange(body.pass_score ?? body.passScore ?? 75, 'pass_score', 50, 100, errors) ?? 75;
  const minLessonCompletionPct = intRange(
    body.min_lesson_completion_pct ?? body.minLessonCompletionPct ?? 80,
    'min_lesson_completion_pct',
    0,
    100,
    errors,
  ) ?? 80;
  const timeLimitMinutes = intRange(
    body.time_limit_minutes ?? body.timeLimitMinutes ?? 15,
    'time_limit_minutes',
    1,
    180,
    errors,
  ) ?? 15;
  const questionCount = intRange(
    body.question_count ?? body.questionCount ?? 10,
    'question_count',
    1,
    100,
    errors,
  ) ?? 10;
  const shuffleQuestions = optBool(body.shuffle_questions ?? body.shuffleQuestions ?? true, 'shuffle_questions', errors) ?? true;
  const shuffleOptions = optBool(body.shuffle_options ?? body.shuffleOptions ?? true, 'shuffle_options', errors) ?? true;
  const retakeCooldownMinutes = intRange(
    body.retake_cooldown_minutes ?? body.retakeCooldownMinutes ?? 5,
    'retake_cooldown_minutes',
    0,
    1440,
    errors,
  ) ?? 5;
  const blueprint = parseBlueprintInput(body.blueprint ?? body.blueprint_json, errors) ?? {
    ...DEFAULT_TEST_BLUEPRINT,
    skills: { ...DEFAULT_TEST_BLUEPRINT.skills },
    difficulties: { ...DEFAULT_TEST_BLUEPRINT.difficulties },
  };

  if (errors.length > 0) throw new HttpError(422, 'Validation failed', errors);

  return {
    stageId: stageId as number,
    title: titleRaw,
    description: descRaw,
    passScore,
    minLessonCompletionPct,
    timeLimitMinutes,
    questionCount,
    shuffleQuestions,
    shuffleOptions,
    retakeCooldownMinutes,
    blueprint,
  };
}

export function parseStageTestPatch(value: unknown): StageTestPatchInput {
  const body = asObj(value);
  const errors: string[] = [];
  const patch: StageTestPatchInput = {};

  if (body.title !== undefined) {
    const t = typeof body.title === 'string' ? body.title.trim() : '';
    if (!t) errors.push('title must not be empty.');
    else if (t.length > 160) errors.push('title must be at most 160 characters.');
    else patch.title = t;
  }
  if (body.description !== undefined) {
    if (body.description === null) patch.description = null;
    else if (typeof body.description === 'string') {
      const d = body.description.trim();
      if (d.length > 600) errors.push('description must be at most 600 characters.');
      else patch.description = d || null;
    } else errors.push('description must be a string.');
  }
  if (body.pass_score !== undefined || body.passScore !== undefined) {
    patch.passScore = intRange(body.pass_score ?? body.passScore, 'pass_score', 50, 100, errors);
  }
  if (body.min_lesson_completion_pct !== undefined || body.minLessonCompletionPct !== undefined) {
    patch.minLessonCompletionPct = intRange(
      body.min_lesson_completion_pct ?? body.minLessonCompletionPct,
      'min_lesson_completion_pct',
      0,
      100,
      errors,
    );
  }
  if (body.time_limit_minutes !== undefined || body.timeLimitMinutes !== undefined) {
    patch.timeLimitMinutes = intRange(
      body.time_limit_minutes ?? body.timeLimitMinutes,
      'time_limit_minutes',
      1,
      180,
      errors,
    );
  }
  if (body.question_count !== undefined || body.questionCount !== undefined) {
    patch.questionCount = intRange(body.question_count ?? body.questionCount, 'question_count', 1, 100, errors);
  }
  if (body.shuffle_questions !== undefined || body.shuffleQuestions !== undefined) {
    patch.shuffleQuestions = optBool(body.shuffle_questions ?? body.shuffleQuestions, 'shuffle_questions', errors);
  }
  if (body.shuffle_options !== undefined || body.shuffleOptions !== undefined) {
    patch.shuffleOptions = optBool(body.shuffle_options ?? body.shuffleOptions, 'shuffle_options', errors);
  }
  if (body.retake_cooldown_minutes !== undefined || body.retakeCooldownMinutes !== undefined) {
    patch.retakeCooldownMinutes = intRange(
      body.retake_cooldown_minutes ?? body.retakeCooldownMinutes,
      'retake_cooldown_minutes',
      0,
      1440,
      errors,
    );
  }
  if (body.blueprint !== undefined || body.blueprint_json !== undefined) {
    patch.blueprint = parseBlueprintInput(body.blueprint ?? body.blueprint_json, errors);
  }

  if (Object.keys(patch).length === 0 && errors.length === 0) {
    errors.push('Provide at least one field to update.');
  }
  if (errors.length > 0) throw new HttpError(422, 'Validation failed', errors);
  return patch;
}

export interface BankQuestionInput {
  lessonId: number | null;
  questionText: string;
  questionType: AdminQuestionType;
  explanation: string;
  audioUrl: string | null;
  wordBank: string[];
  cefrLevel: CefrLevel;
  skill: QuestionSkill;
  topic: string | null;
  grammarPoint: string | null;
  difficultyLevel: number;
  cognitiveLevel: CognitiveLevel;
  sourceReference: string | null;
  isForFinalTest: boolean;
  answers: Array<{ answerText: string; isCorrect: boolean }>;
}

export function difficultyLegacyFromLevel(level: number): 'beginner' | 'intermediate' | 'advanced' {
  if (level <= 2) return 'beginner';
  if (level === 3) return 'intermediate';
  return 'advanced';
}

export function parseBankQuestionInput(value: unknown, defaultCefr: CefrLevel = 'A1'): BankQuestionInput {
  const body = asObj(value);
  const errors: string[] = [];

  const questionText = typeof (body.question_text ?? body.questionText) === 'string'
    ? String(body.question_text ?? body.questionText).trim()
    : '';
  if (!questionText) errors.push('question_text is required.');
  else if (questionText.length > 5000) errors.push('question_text must be at most 5000 characters.');

  const rawType = body.question_type ?? body.questionType ?? 'multiple_choice';
  let questionType: AdminQuestionType = 'multiple_choice';
  if (typeof rawType !== 'string' || !(QUESTION_TYPES as readonly string[]).includes(rawType)) {
    errors.push(`question_type must be one of ${QUESTION_TYPES.join(', ')}.`);
  } else {
    questionType = rawType as AdminQuestionType;
  }

  const explanation = typeof body.explanation === 'string' ? body.explanation.trim() : '';
  if (!explanation) errors.push('explanation is required.');
  else if (explanation.length > 2000) errors.push('explanation must be at most 2000 characters.');

  const rawCefr = body.cefr_level ?? body.cefrLevel ?? defaultCefr;
  let cefrLevel: CefrLevel = defaultCefr;
  if (typeof rawCefr !== 'string' || !(CEFR_LEVELS as readonly string[]).includes(rawCefr)) {
    errors.push(`cefr_level must be one of ${CEFR_LEVELS.join(', ')}.`);
  } else {
    cefrLevel = rawCefr as CefrLevel;
  }

  const rawSkill = body.skill ?? 'vocabulary';
  let skill: QuestionSkill = 'vocabulary';
  if (typeof rawSkill !== 'string' || !(QUESTION_SKILLS as readonly string[]).includes(rawSkill)) {
    errors.push(`skill must be one of ${QUESTION_SKILLS.join(', ')}.`);
  } else {
    skill = rawSkill as QuestionSkill;
  }

  const difficultyLevel = intRange(
    body.difficulty_level ?? body.difficultyLevel ?? 2,
    'difficulty_level',
    1,
    5,
    errors,
  ) ?? 2;

  const rawCog = body.cognitive_level ?? body.cognitiveLevel ?? 'understand';
  let cognitiveLevel: CognitiveLevel = 'understand';
  if (typeof rawCog !== 'string' || !(COGNITIVE_LEVELS as readonly string[]).includes(rawCog)) {
    errors.push(`cognitive_level must be one of ${COGNITIVE_LEVELS.join(', ')}.`);
  } else {
    cognitiveLevel = rawCog as CognitiveLevel;
  }

  const topic = typeof body.topic === 'string' && body.topic.trim() ? body.topic.trim().slice(0, 120) : null;
  const grammarPoint = typeof (body.grammar_point ?? body.grammarPoint) === 'string'
    && String(body.grammar_point ?? body.grammarPoint).trim()
    ? String(body.grammar_point ?? body.grammarPoint).trim().slice(0, 160)
    : null;
  const sourceReference = typeof (body.source_reference ?? body.sourceReference) === 'string'
    && String(body.source_reference ?? body.sourceReference).trim()
    ? String(body.source_reference ?? body.sourceReference).trim().slice(0, 255)
    : null;
  const audioUrl = typeof (body.audio_url ?? body.audioUrl) === 'string'
    && String(body.audio_url ?? body.audioUrl).trim()
    ? String(body.audio_url ?? body.audioUrl).trim().slice(0, 2048)
    : null;

  let lessonId: number | null = null;
  const rawLessonId = body.lesson_id ?? body.lessonId;
  if (rawLessonId !== undefined && rawLessonId !== null && rawLessonId !== '') {
    const lid = Number(rawLessonId);
    if (!Number.isInteger(lid) || lid < 1) errors.push('lesson_id must be a positive integer.');
    else lessonId = lid;
  }

  const isForFinalTest = optBool(body.is_for_final_test ?? body.isForFinalTest ?? true, 'is_for_final_test', errors) ?? true;

  let answers: Array<{ answerText: string; isCorrect: boolean }> = [];
  if (questionType === 'speaking') {
    answers = questionText ? speakingAnswers(questionText) : [];
  } else {
    const rawAnswers = body.answers;
    if (!Array.isArray(rawAnswers) || rawAnswers.length === 0) {
      errors.push('answers must be a non-empty array.');
    } else {
      for (const [idx, entry] of rawAnswers.entries()) {
        const item = asObj(entry);
        const text = typeof (item.answer_text ?? item.answerText) === 'string'
          ? String(item.answer_text ?? item.answerText).trim()
          : '';
        if (!text) {
          errors.push(`answers[${idx}].answer_text is required.`);
          continue;
        }
        const isCorrect = item.is_correct === true || item.isCorrect === true || item.is_correct === 1 || item.isCorrect === 1;
        answers.push({ answerText: text, isCorrect });
      }
      const correctCount = answers.filter((a) => a.isCorrect).length;
      if (correctCount !== 1) errors.push('answers must contain exactly one correct answer.');
      if (CHOICE_QUESTION_TYPES.includes(questionType) && answers.length < 2) {
        errors.push('Choice questions require at least 2 answers.');
      }
    }
  }

  const correctAnswer = answers.find((a) => a.isCorrect)?.answerText ?? '';
  const wordBank = questionType === 'speaking'
    ? []
    : normalizeWordBank(body.word_bank ?? body.wordBank, correctAnswer);

  if (errors.length > 0) throw new HttpError(422, 'Validation failed', errors);

  return {
    lessonId,
    questionText,
    questionType,
    explanation,
    audioUrl,
    wordBank,
    cefrLevel,
    skill,
    topic,
    grammarPoint,
    difficultyLevel,
    cognitiveLevel,
    sourceReference,
    isForFinalTest,
    answers,
  };
}

export function parseQuestionIdsList(value: unknown): number[] {
  const body = asObj(value);
  const raw = body.question_ids ?? body.questionIds;
  if (!Array.isArray(raw)) throw new HttpError(422, 'question_ids must be an array of integers.');
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    const id = Number(item);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(422, 'question_ids must contain positive integers.');
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}
