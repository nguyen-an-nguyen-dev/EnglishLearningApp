import { env } from '../../config/env';
import { HttpError } from '../../middleware/error-handler';
import { classifyChatIntent } from './ai.decisions';
import type { ReplyFlavor } from './ai.decisions';
import { explicitLearningIntent, isPlainTutorChat } from './ai.intent';
import { isTutorExampleRecall } from './ai.memory';
import { MAX_REPLY_TOKENS, generateReply } from './ai.provider';
import type { AiReply, ChatContext, ChatIntent, ProviderMessage } from './ai.types';

/**
 * One chat turn: the router (ai.decisions.ts) may re-read the intent, then one
 * model call (ai.provider.ts: Token Harbor DeepSeek, then Gemini Flash) writes
 * the reply. There is no review or repair step. The deterministic answer is
 * used only when every provider fails.
 */

/** The buddy must stay responsive even when a provider is slow. */
const COACH_TIMEOUT_MS = 25_000;
/** Below this there is no point starting another provider call. */
const MIN_STEP_MS = 750;

export interface TurnRequest {
  messages: ProviderMessage[];
  flavor: ReplyFlavor;
  /** Deterministic answer built from real rows; used when every provider fails. */
  offline: AiReply | null;
  maxTokens?: number;
  brief?: boolean;
  buddy?: boolean;
  /** When true, verifies the reply includes a fill-in-the-blank (___) and answer line, repairing once if missing. */
  validatePractice?: boolean;
  signal?: AbortSignal;
  onDraft?: (text: string) => void;
}

const PRACTICE_REPAIR_PROMPT = [
  'Câu trả lời vừa rồi thiếu câu hỏi điền khuyết có chỗ trống ___ hoặc thiếu dòng “Đáp án:” / “Answer:”.',
  'Hãy viết lại đầy đủ ngay trong trường reply (dùng ngôn ngữ người học yêu cầu): gồm 1 câu hỏi có chỗ trống ___ và dòng cuối ghi “Đáp án:” (tiếng Việt) hoặc “Answer:” (tiếng Anh).',
].join(' ');

export function hasCompletePracticeExercise(reply: string): boolean {
  return /_{2,}/.test(reply) && /(?:đáp án|answer)\s*:/iu.test(reply);
}

/**
 * Only the client's default `chat` intent is worth re-routing: an explicit
 * intent is already a real signal and is never overridden. Any failure keeps the
 * incoming intent.
 */
export async function resolveTurnIntent(
  message: string,
  intent: ChatIntent,
  context: ChatContext | null,
  signal?: AbortSignal,
): Promise<ChatIntent> {
  signal?.throwIfAborted();
  if (intent !== 'chat') return intent;
  const local = explicitLearningIntent(message);
  if (local) return local;
  if (isPlainTutorChat(message) || isTutorExampleRecall(message)) return 'chat';
  const decision = await classifyChatIntent(message, context, signal);
  signal?.throwIfAborted();
  return decision?.confident ? decision.intent : intent;
}

/** Time left for one step, or null when the turn budget is spent. */
function stepBudget(deadline: number, stepTimeoutMs: number): number | null {
  const left = Math.min(stepTimeoutMs, deadline - Date.now());
  return left >= MIN_STEP_MS ? left : null;
}

export async function answerTurn(request: TurnRequest): Promise<AiReply> {
  request.signal?.throwIfAborted();
  const deadline = Date.now() + env.aiTurnBudgetMs;
  const timeoutMs = stepBudget(
    deadline,
    request.buddy ? 12_000 : request.flavor === 'coach' ? COACH_TIMEOUT_MS : env.aiTimeoutMs,
  );
  if (timeoutMs === null) {
    if (request.offline) return request.offline;
    throw new HttpError(504, 'The AI response timed out. Please try again.');
  }

  try {
    const reply = await generateReply(request.messages, {
      timeoutMs,
      maxTokens: request.maxTokens ?? MAX_REPLY_TOKENS,
      brief: request.brief,
      buddy: request.buddy,
      signal: request.signal,
      onDraft: request.validatePractice ? undefined : request.onDraft,
    });
    if (request.validatePractice && !hasCompletePracticeExercise(reply.reply)) {
      const repairTimeout = stepBudget(deadline, request.buddy ? 10_000 : env.aiTimeoutMs);
      if (repairTimeout !== null) {
        try {
          const repaired = await generateReply(
            [
              ...request.messages,
              { role: 'assistant', content: JSON.stringify({ reply: reply.reply, feedback: [], followups: [], action: null, reminder: null }) },
              { role: 'user', content: PRACTICE_REPAIR_PROMPT },
            ],
            {
              timeoutMs: repairTimeout,
              maxTokens: request.maxTokens ?? MAX_REPLY_TOKENS,
              brief: false,
              buddy: request.buddy,
              signal: request.signal,
            },
          );
          if (hasCompletePracticeExercise(repaired.reply)) return repaired;
        } catch {
          // Keep the initial reply if the repair attempt fails.
        }
      }
    }
    return reply;
  } catch (error) {
    request.signal?.throwIfAborted();
    // A provider outage is exactly why the deterministic answer exists.
    if (request.offline) return request.offline;
    throw error;
  }
}
