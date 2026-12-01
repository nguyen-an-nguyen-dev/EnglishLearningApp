import type { AudioStreamBuffer } from 'expo-audio';

const MODEL = 'assemblyai-stt-3-7-realtime';
const SAMPLE_RATE = 16_000;
const MAX_BUFFER_BYTES = SAMPLE_RATE * 2 * 4;
const TERMINATE = JSON.stringify({ type: 'Terminate' });

export interface BuddyLiveSpeech {
  push(buffer: AudioStreamBuffer): void;
  finish(): Promise<string | null>;
  cancel(): void;
}

function toMono16k(buffer: AudioStreamBuffer): Uint8Array {
  const source = new Int16Array(buffer.data);
  const channels = Math.max(1, buffer.channels);
  const sourceFrames = Math.floor(source.length / channels);
  const targetFrames = Math.floor(sourceFrames * SAMPLE_RATE / buffer.sampleRate);
  const result = new Int16Array(targetFrames);
  for (let frame = 0; frame < targetFrames; frame += 1) {
    const sourceFrame = Math.min(sourceFrames - 1, Math.floor(frame * buffer.sampleRate / SAMPLE_RATE));
    let total = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      total += source[sourceFrame * channels + channel] ?? 0;
    }
    result[frame] = total / channels;
  }
  return new Uint8Array(result.buffer);
}

export function createBuddyLiveSpeech(token: string, onTranscript: (text: string) => void): BuddyLiveSpeech {
  let state: 'connecting' | 'streaming' | 'terminating' | 'closed' = 'connecting';
  let socket: WebSocket | null = null;
  let queuedBytes = 0;
  const queuedFrames: Uint8Array[] = [];
  const turns = new Map<number, { text: string; final: boolean }>();
  let connectTimer: ReturnType<typeof setTimeout>;
  let finishTimer: ReturnType<typeof setTimeout> | null = null;
  let resolveTranscript!: (text: string | null) => void;
  const transcript = new Promise<string | null>((resolve) => { resolveTranscript = resolve; });

  const close = (text: string | null) => {
    if (state === 'closed') return;
    state = 'closed';
    clearTimeout(connectTimer);
    if (finishTimer) clearTimeout(finishTimer);
    const activeSocket = socket;
    socket = null;
    if (activeSocket) {
      activeSocket.onclose = null;
      activeSocket.onerror = null;
      activeSocket.onmessage = null;
      activeSocket.close();
    }
    queuedFrames.length = 0;
    resolveTranscript(text);
  };

  function flush() {
    if (state !== 'streaming' || socket?.readyState !== WebSocket.OPEN) return;
    try {
      while (queuedFrames.length > 0) {
        if (socket.bufferedAmount > MAX_BUFFER_BYTES) {
          close(null);
          return;
        }
        const frame = queuedFrames.shift();
        if (frame) socket.send(frame);
      }
      queuedBytes = 0;
    } catch {
      close(null);
    }
  }

  connectTimer = setTimeout(() => close(null), 4_500);
  try {
    const url = new URL('wss://streaming.assemblyai.com/v3/ws');
    url.search = new URLSearchParams({
      token,
      speech_model: MODEL,
      sample_rate: String(SAMPLE_RATE),
      encoding: 'pcm_s16le',
      mode: 'min_latency',
    }).toString();
    socket = new WebSocket(url.toString());
    socket.onmessage = ({ data }) => {
      if (state === 'closed' || typeof data !== 'string') return;
      try {
        const message = JSON.parse(data) as {
          type?: string;
          turn_order?: number;
          transcript?: string;
          end_of_turn?: boolean;
          turn_is_formatted?: boolean;
          configuration?: { model?: string };
        };
        if (message.type === 'Begin') {
          if (message.configuration?.model && message.configuration.model !== MODEL) {
            close(null);
            return;
          }
          state = 'streaming';
          clearTimeout(connectTimer);
          flush();
        } else if (message.type === 'Turn' && Number.isInteger(message.turn_order)) {
          const text = typeof message.transcript === 'string' ? message.transcript : '';
          turns.set(message.turn_order as number, {
            text,
            final: message.end_of_turn === true && message.turn_is_formatted === true,
          });
          onTranscript([...turns.entries()].sort(([a], [b]) => a - b).map(([, turn]) => turn.text).join(' ').trim().slice(0, 500));
        } else if (message.type === 'Termination') {
          if (state !== 'terminating') {
            close(null);
            return;
          }
          const orderedTurns = [...turns.entries()].sort(([a], [b]) => a - b).map(([, turn]) => turn);
          if (orderedTurns.some((turn) => !turn.final)) {
            close(null);
            return;
          }
          const text = orderedTurns.map((turn) => turn.text).join(' ').replace(/\s+/gu, ' ').trim();
          close(/[\p{L}\p{N}]/u.test(text) ? text.slice(0, 500) : '');
        } else if (message.type === 'Error') {
          close(null);
        }
      } catch {
        close(null);
      }
    };
    socket.onerror = () => close(null);
    socket.onclose = () => close(null);
  } catch {
    close(null);
  }

  return {
    push(buffer) {
      if (state === 'closed') return;
      const frame = toMono16k(buffer);
      if (!frame.byteLength) return;
      if (state === 'streaming' && socket?.readyState === WebSocket.OPEN) {
        try {
          if (socket.bufferedAmount + frame.byteLength > MAX_BUFFER_BYTES) {
            close(null);
            return;
          }
          socket.send(frame);
        } catch {
          close(null);
        }
        return;
      }
      queuedBytes += frame.byteLength;
      if (queuedBytes > MAX_BUFFER_BYTES) {
        close(null);
        return;
      }
      queuedFrames.push(frame);
    },
    finish() {
      if (state === 'closed') return transcript;
      if (state !== 'streaming' || socket?.readyState !== WebSocket.OPEN) {
        close(null);
        return transcript;
      }
      state = 'terminating';
      finishTimer = setTimeout(() => close(null), 2_600);
      try {
        socket.send(TERMINATE);
      } catch {
        close(null);
      }
      return transcript;
    },
    cancel() {
      close(null);
    },
  };
}
