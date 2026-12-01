import type { BuddyTab } from './buddy';

export type BuddyVoiceCommand =
  | { kind: 'tab'; tab: BuddyTab }
  | { kind: 'review' };

export function normalizeSpoken(text: string): string {
  return text.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const routes = new Map<string, BuddyVoiceCommand>();

function add(phrases: string[], command: BuddyVoiceCommand): void {
  phrases.forEach((phrase) => routes.set(normalizeSpoken(phrase), command));
}

add(['ôn tập', 'ôn lại', 'ôn bài', 'bài ôn tập', 'bài cần ôn', 'phiên ôn tập', 'ôn từ', 'tới lịch ôn', 'lịch ôn', 'review'], { kind: 'review' });
add(['bảng xếp hạng', 'xếp hạng', 'bảng hạng', 'league', 'bxh'], { kind: 'tab', tab: 'rankings' });
add(['thi đua', 'thi đấu', 'đấu trường', 'đấu từ vựng', '1v1', 'đấu 1v1'], { kind: 'tab', tab: 'compete' });
add(['dịch', 'dịch tài liệu', 'trang dịch', 'translate'], { kind: 'tab', tab: 'translate' });
add(['video', 'học qua video', 'thư viện video'], { kind: 'tab', tab: 'videos' });
add(['gara', 'cửa hàng', 'shop', 'mua phụ tùng', 'cửa hàng gara'], { kind: 'tab', tab: 'shop' });
add(['hồ sơ', 'trang cá nhân', 'profile', 'tài khoản', 'thông tin cá nhân'], { kind: 'tab', tab: 'profile' });
add(['lộ trình', 'học tập', 'trang học', 'bài học', 'roadmap', 'lộ trình học'], { kind: 'tab', tab: 'study' });

const prefixes = [
  'đưa mình tới', 'đưa tôi tới', 'cho mình xem', 'cho tôi xem', 'chuyển sang',
  'chuyển qua', 'mình muốn', 'tôi muốn', 'đi tới', 'đi đến', 'mở ra',
  'mở trang', 'mở màn', 'mở', 'vào', 'đi', 'tới', 'qua', 'xem', 'chuyển',
].map(normalizeSpoken).sort((a, b) => b.length - a.length);

const suffixes = [
  'giúp mình', 'giúp tôi', 'hộ mình', 'luôn', 'với', 'nhé', 'nha', 'nào', 'rồi', 'đi', 'ạ',
].map(normalizeSpoken).sort((a, b) => b.length - a.length);

function trimEdge(words: string[], candidates: string[], fromStart: boolean): string[] {
  let current = words;
  for (;;) {
    const candidate = candidates.find((phrase) => {
      const part = phrase.split(' ');
      if (current.length <= part.length) return false;
      const offset = fromStart ? 0 : current.length - part.length;
      return part.every((word, index) => current[offset + index] === word);
    });
    if (!candidate) return current;
    const count = candidate.split(' ').length;
    current = fromStart ? current.slice(count) : current.slice(0, -count);
  }
}

export function routeBuddyVoiceCommand(text: string): BuddyVoiceCommand | null {
  if (/[?？]/u.test(text)) return null;
  const normalized = normalizeSpoken(text);
  if (!normalized) return null;
  const direct = routes.get(normalized);
  if (direct) return direct;
  const words = trimEdge(trimEdge(normalized.split(' '), prefixes, true), suffixes, false);
  if (words.join(' ') === 'video') return null;
  return routes.get(words.join(' ')) ?? null;
}
