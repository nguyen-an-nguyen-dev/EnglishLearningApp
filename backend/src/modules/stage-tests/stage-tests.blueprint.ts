import {
  DEFAULT_TEST_BLUEPRINT,
  QUESTION_SKILLS,
  type BankQuestionRow,
  type BreakdownBucket,
  type GradedAttemptItem,
  type QuestionSkill,
  type SkillBreakdownSummary,
  type TestBlueprint,
} from './stage-tests.types';

export type DifficultyBucket = 'easy' | 'medium' | 'hard';

export function difficultyBucket(level: number): DifficultyBucket {
  if (level <= 2) return 'easy';
  if (level === 3) return 'medium';
  return 'hard';
}

export function parseBlueprint(raw: unknown): TestBlueprint {
  if (!raw) return { ...DEFAULT_TEST_BLUEPRINT, skills: { ...DEFAULT_TEST_BLUEPRINT.skills }, difficulties: { ...DEFAULT_TEST_BLUEPRINT.difficulties } };
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw) as unknown;
    } catch {
      return { ...DEFAULT_TEST_BLUEPRINT, skills: { ...DEFAULT_TEST_BLUEPRINT.skills }, difficulties: { ...DEFAULT_TEST_BLUEPRINT.difficulties } };
    }
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return { ...DEFAULT_TEST_BLUEPRINT, skills: { ...DEFAULT_TEST_BLUEPRINT.skills }, difficulties: { ...DEFAULT_TEST_BLUEPRINT.difficulties } };
  }
  const record = obj as Record<string, unknown>;
  const rawSkills = (typeof record.skills === 'object' && record.skills !== null && !Array.isArray(record.skills))
    ? (record.skills as Record<string, unknown>)
    : {};
  const skills: Partial<Record<QuestionSkill, number>> = {};
  for (const skill of QUESTION_SKILLS) {
    const val = Number(rawSkills[skill]);
    if (Number.isFinite(val) && val > 0) skills[skill] = Math.round(val);
  }

  const rawDiff = (typeof record.difficulties === 'object' && record.difficulties !== null && !Array.isArray(record.difficulties))
    ? (record.difficulties as Record<string, unknown>)
    : {};
  const easy = Number.isFinite(Number(rawDiff.easy)) && Number(rawDiff.easy) >= 0 ? Math.round(Number(rawDiff.easy)) : DEFAULT_TEST_BLUEPRINT.difficulties.easy;
  const medium = Number.isFinite(Number(rawDiff.medium)) && Number(rawDiff.medium) >= 0 ? Math.round(Number(rawDiff.medium)) : DEFAULT_TEST_BLUEPRINT.difficulties.medium;
  const hard = Number.isFinite(Number(rawDiff.hard)) && Number(rawDiff.hard) >= 0 ? Math.round(Number(rawDiff.hard)) : DEFAULT_TEST_BLUEPRINT.difficulties.hard;

  return {
    skills: Object.keys(skills).length > 0 ? skills : { ...DEFAULT_TEST_BLUEPRINT.skills },
    difficulties: (easy + medium + hard) > 0 ? { easy, medium, hard } : { ...DEFAULT_TEST_BLUEPRINT.difficulties },
  };
}

/** Normalize proportional weights to integer quotas that sum to `total`. */
export function allocateQuotas(weights: Record<string, number>, total: number): Record<string, number> {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  if (entries.length === 0 || total <= 0) return {};
  const sum = entries.reduce((acc, [, w]) => acc + w, 0);
  const exact = entries.map(([key, w]) => ({ key, exact: (w / sum) * total }));
  const quotas: Record<string, number> = {};
  let assigned = 0;
  for (const item of exact) {
    const floor = Math.floor(item.exact);
    quotas[item.key] = floor;
    assigned += floor;
  }
  const remainders = exact
    .map((item) => ({ key: item.key, rem: item.exact - Math.floor(item.exact) }))
    .sort((a, b) => b.rem - a.rem);
  for (let i = 0; assigned < total && i < remainders.length; i++, assigned++) {
    quotas[remainders[i].key] += 1;
  }
  return quotas;
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface SelectQuestionsOptions {
  pool: BankQuestionRow[];
  questionCount: number;
  blueprint: TestBlueprint;
  previouslySeenIds?: Set<number>;
  shuffleQuestions?: boolean;
  rng?: () => number;
}

/**
 * Selects `questionCount` questions from `pool` matching `blueprint` skill and
 * difficulty quotas as closely as possible, while strongly preferring questions
 * NOT in `previouslySeenIds` so retakes receive a fresh set of items.
 */
export function selectQuestionsByBlueprint(options: SelectQuestionsOptions): BankQuestionRow[] {
  const {
    pool,
    questionCount,
    blueprint,
    previouslySeenIds = new Set<number>(),
    shuffleQuestions = true,
    rng = Math.random,
  } = options;

  if (pool.length <= questionCount) {
    return shuffleQuestions ? shuffleArray(pool, rng) : [...pool];
  }

  const skillQuotas = allocateQuotas(
    Object.fromEntries(Object.entries(blueprint.skills).map(([k, v]) => [k, Number(v ?? 0)])),
    questionCount,
  );
  const diffQuotas = allocateQuotas(blueprint.difficulties, questionCount);

  // Shuffle within unseen and seen partitions so every attempt gets variety
  const unseen = shuffleArray(pool.filter((q) => !previouslySeenIds.has(q.id)), rng);
  const seen = shuffleArray(pool.filter((q) => previouslySeenIds.has(q.id)), rng);
  const candidates = [...unseen, ...seen];

  const picked: BankQuestionRow[] = [];
  const pickedIds = new Set<number>();

  const remainingSkill: Record<string, number> = { ...skillQuotas };
  const remainingDiff: Record<string, number> = { ...diffQuotas };

  // Pass 1: Match BOTH remaining skill AND remaining difficulty (prefer unseen first)
  for (const q of candidates) {
    if (picked.length >= questionCount) break;
    const dBucket = difficultyBucket(Number(q.difficulty_level ?? 1));
    if ((remainingSkill[q.skill] ?? 0) > 0 && (remainingDiff[dBucket] ?? 0) > 0) {
      picked.push(q);
      pickedIds.add(q.id);
      remainingSkill[q.skill] -= 1;
      remainingDiff[dBucket] -= 1;
    }
  }

  // Pass 2: Match remaining skill quota
  for (const q of candidates) {
    if (picked.length >= questionCount) break;
    if (pickedIds.has(q.id)) continue;
    if ((remainingSkill[q.skill] ?? 0) > 0) {
      picked.push(q);
      pickedIds.add(q.id);
      remainingSkill[q.skill] -= 1;
      const dBucket = difficultyBucket(Number(q.difficulty_level ?? 1));
      if ((remainingDiff[dBucket] ?? 0) > 0) remainingDiff[dBucket] -= 1;
    }
  }

  // Pass 3: Match remaining difficulty quota
  for (const q of candidates) {
    if (picked.length >= questionCount) break;
    if (pickedIds.has(q.id)) continue;
    const dBucket = difficultyBucket(Number(q.difficulty_level ?? 1));
    if ((remainingDiff[dBucket] ?? 0) > 0) {
      picked.push(q);
      pickedIds.add(q.id);
      remainingDiff[dBucket] -= 1;
    }
  }

  // Pass 4: Fill any remaining slots from candidates (unseen first)
  for (const q of candidates) {
    if (picked.length >= questionCount) break;
    if (pickedIds.has(q.id)) continue;
    picked.push(q);
    pickedIds.add(q.id);
  }

  if (shuffleQuestions) {
    return shuffleArray(picked, rng);
  }
  return picked.sort((a, b) => Number(a.difficulty_level) - Number(b.difficulty_level) || a.id - b.id);
}

export function buildSkillBreakdown(items: GradedAttemptItem[]): SkillBreakdownSummary {
  const skillMap = new Map<string, { correct: number; total: number }>();
  const topicMap = new Map<string, { correct: number; total: number }>();

  for (const item of items) {
    const s = skillMap.get(item.skill) ?? { correct: 0, total: 0 };
    s.total += 1;
    if (item.is_correct) s.correct += 1;
    skillMap.set(item.skill, s);

    const topicKey = item.topic?.trim() || item.grammar_point?.trim() || item.skill;
    const t = topicMap.get(topicKey) ?? { correct: 0, total: 0 };
    t.total += 1;
    if (item.is_correct) t.correct += 1;
    topicMap.set(topicKey, t);
  }

  const toBuckets = (map: Map<string, { correct: number; total: number }>): BreakdownBucket[] =>
    Array.from(map.entries())
      .map(([key, stat]) => ({
        key,
        correct: stat.correct,
        total: stat.total,
        accuracy_pct: stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0,
      }))
      .sort((a, b) => a.accuracy_pct - b.accuracy_pct || a.key.localeCompare(b.key));

  return {
    by_skill: toBuckets(skillMap),
    by_topic: toBuckets(topicMap),
  };
}

export type ItemAnalysisFlag = 'too_easy' | 'too_hard' | 'difficulty_mismatch' | 'low_discrimination';

export function evaluateItemFlags(
  declaredDifficulty: number,
  attempts: number,
  correctRatePct: number,
  discriminationIndex: number | null,
): ItemAnalysisFlag[] {
  if (attempts < 3) return [];
  const flags: ItemAnalysisFlag[] = [];
  if (correctRatePct >= 92) flags.push('too_easy');
  if (correctRatePct <= 25) flags.push('too_hard');

  // Empirical difficulty vs declared 1-5:
  // Easy (1-2) expected >= 65%, Medium (3) expected 40-85%, Hard (4-5) expected <= 70%
  if (declaredDifficulty <= 2 && correctRatePct < 45) flags.push('difficulty_mismatch');
  if (declaredDifficulty >= 4 && correctRatePct > 85) flags.push('difficulty_mismatch');

  if (discriminationIndex !== null && discriminationIndex < 0.1) {
    flags.push('low_discrimination');
  }
  return flags;
}
