import { arenaImages } from './arena-image-assets';
import { loadArenaImage } from './arena-image-source';

type Reply = { type: 'arena-image-result'; key: string; src: string | null };

export function serveArenaImage(data: string, send: (reply: Reply) => void): boolean {
  let message: { type?: string; key?: unknown };
  try {
    message = JSON.parse(data);
  } catch {
    return false;
  }
  if (message?.type !== 'arena-image') return false;
  if (typeof message.key !== 'string' || !/^w-\d+\.jpg$/.test(message.key)) return true;

  const key = message.key;
  const moduleId = arenaImages[key];
  if (moduleId === undefined) {
    send({ type: 'arena-image-result', key, src: null });
  } else {
    void loadArenaImage(moduleId).catch(() => null)
      .then((src) => send({ type: 'arena-image-result', key, src }));
  }
  return true;
}
