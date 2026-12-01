import { useEffect, useState } from 'react';
import { arenaImageKey } from './arena-image-key';
import { arenaMediaUrl, emit, runtime } from './runtime';

type Reply = { type: 'arena-image-result'; key: string; src: string | null };
const listeners = new Map<string, (src: string | null) => void>();

function receive(reply: Reply) {
  if (reply?.type === 'arena-image-result') listeners.get(reply.key)?.(reply.src);
}

if (runtime.mode === 'arena') {
  window.receiveMobileArenaImage = receive;
  window.addEventListener('message', (event) => {
    if (event.source === window.parent && event.origin === runtime.parentOrigin) receive(event.data);
  });
}

export function useArenaImage(url: string | null) {
  const key = url ? arenaImageKey(url) : undefined;
  const [resolved, setResolved] = useState<{ key: string; src: string | null }>();
  const [failed, setFailed] = useState<string | null>(null);
  const src = key ? (resolved?.key === key ? resolved.src : null) : url && arenaMediaUrl(url);

  useEffect(() => {
    if (!key) return;
    listeners.set(key, (value) => setResolved({ key, src: value }));
    emit({ type: 'arena-image', key });
    return () => { listeners.delete(key); };
  }, [key]);

  useEffect(() => setFailed(null), [src]);
  return { src: src === failed ? null : src, onError: () => setFailed(src) };
}
