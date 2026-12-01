import { request } from './api';

export type BuddyIntent = 'chat' | 'plan' | 'explain' | 'how' | 'practice';
export type BuddyTab = 'study' | 'videos' | 'translate' | 'compete' | 'rankings' | 'shop' | 'profile';

export interface BuddyTarget {
  tab?: BuddyTab;
  lessonId?: number;
  lessonTitle?: string;
  mode?: 'open' | 'reveal';
  videoId?: number;
  highlight?: string;
}

export interface BuddyAction {
  kind: 'open_video' | 'open_lesson' | 'open_tab' | 'open_notebook' | 'open_review' | 'show_shop_item' | 'spotlight';
  label: string;
  tab?: BuddyTarget['tab'];
  videoId?: number;
  videoTitle?: string;
  lessonId?: number;
  mode?: 'open' | 'reveal';
  lessonTitle?: string;
  highlight?: string;
}

export interface ReminderSuggestion {
  title: string;
  in_minutes: number | null;
  at_time: string | null;
  body: string | null;
}

export interface BuddyAnswer {
  reply: string;
  language?: 'vi' | 'en';
  followups: string[];
  keepChatOpen?: boolean;
  action: BuddyAction | null;
  actions?: BuddyAction[];
  suggestion: ReminderSuggestion | null;
  route?: 'open_prompt' | 'navigate';
}

export interface BuddyConversationEntry {
  id: number;
  role: 'user' | 'agent';
  text: string;
  answer?: BuddyAnswer;
}

export interface BuddyNudge {
  id: string;
  kind: string;
  tone: 'calm' | 'push' | 'proud';
  title: string;
  body: string;
  action: { label: string; target: BuddyTarget };
}

export interface BuddyFeed {
  nudges: BuddyNudge[];
  greeting: string;
}

export interface StudyReminder {
  id: number;
  title: string;
  body: string | null;
  due_at: string;
  target: BuddyTarget | null;
  created_at: string;
  delivered_at: string | null;
  dismissed_at: string | null;
  is_due: boolean;
}

export interface BuddyContext {
  tab: BuddyTab;
  focus?: string;
  detail?: string;
}

export async function getBuddyFeed(): Promise<BuddyFeed> {
  return request<BuddyFeed>('/buddy/nudges');
}

export async function listBuddyReminders(): Promise<StudyReminder[]> {
  const data = await request<{ reminders: StudyReminder[] }>('/reminders');
  return data.reminders;
}

export function startBuddyVoiceSession(signal: AbortSignal): Promise<{ token: string | null }> {
  return request('/buddy/voice/session', { method: 'POST', signal });
}

export async function askBuddy(
  question: string,
  context: BuddyContext,
  intent: BuddyIntent = 'chat',
  signal?: AbortSignal,
  onDraft?: (text: string) => void,
): Promise<BuddyAnswer> {
  const contentType = 'application/x-ndjson';
  const timeout = AbortSignal.timeout(40_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  return request<BuddyAnswer>('/buddy/ask', {
    method: 'POST',
    body: JSON.stringify({ question, context, intent }),
    signal: requestSignal,
    headers: onDraft ? { Accept: contentType } : undefined,
  }, undefined, onDraft && {
    contentType,
    read: (response) => readBuddyStream(response, onDraft),
  });
}

export async function acceptBuddyReminder(
  suggestion: ReminderSuggestion,
  target: BuddyTarget | null,
): Promise<StudyReminder> {
  const data = await request<{ reminder: StudyReminder }>('/buddy/reminder-suggestion', {
    method: 'POST',
    body: JSON.stringify({ suggestion, target }),
  });
  return data.reminder;
}

export async function dismissBuddyReminder(reminderId: number): Promise<void> {
  await request(`/reminders/${reminderId}`, { method: 'DELETE' });
}

async function readBuddyStream(response: Response, onDraft: (text: string) => void): Promise<BuddyAnswer> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Không tải được câu trả lời của Bác Turbo.');
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = done ? '' : (lines.pop() ?? '');
      if (buffer.length > 64_000) throw new Error('Câu trả lời của Bác Turbo quá dài.');
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as { type?: string; text?: unknown; data?: BuddyAnswer };
        if (event.type === 'draft' && typeof event.text === 'string') onDraft(event.text);
        if (event.type === 'answer' && typeof event.data?.reply === 'string') return event.data;
        if (event.type === 'error') throw new Error('Không tải được câu trả lời của Bác Turbo.');
      }
      if (done) throw new Error('Không tải được câu trả lời của Bác Turbo.');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
