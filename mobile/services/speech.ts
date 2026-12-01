import { File, Paths } from 'expo-file-system';
import { API_BASE_URL, readToken, request } from './api';

export interface SpeechTranscript {
  text: string;
  language: string | null;
  provider: 'assemblyai';
  model: string | null;
}

interface SpeechResponse {
  success?: boolean;
  data?: SpeechTranscript;
  error?: string;
  message?: string;
}

export interface SpeechStatus {
  backend: boolean;
  buddyStreaming?: boolean;
  maxBytes?: number;
}

let speechFileSequence = 0;

export function getSpeechStatus(): Promise<SpeechStatus> {
  return request<SpeechStatus>('/speech/status');
}

export async function transcribeAudioFile(
  uri: string,
  token: string,
  signal: AbortSignal,
  lang: 'en' | 'vi' | null = null,
): Promise<SpeechTranscript> {
  const audioFile = new File(uri);
  const mimeType = audioFile.extension.toLowerCase() === '.webm' ? 'audio/webm'
    : audioFile.extension.toLowerCase() === '.wav' ? 'audio/wav'
      : 'audio/mp4';
  const path = lang ? `/speech/transcribe?lang=${lang}` : '/speech/transcribe';
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': mimeType,
    },
    body: audioFile,
    signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
  });
  const body = await response.json().catch(() => ({})) as SpeechResponse;
  if (!response.ok || !body.success || !body.data) {
    throw new Error(body.error || body.message || 'Không nhận diện được giọng nói. Hãy thử lại nhé.');
  }
  return body.data;
}

export async function synthesizeSpeechFile(
  text: string,
  lang: 'en' | 'vi',
  signal: AbortSignal,
): Promise<string> {
  const token = await readToken();
  if (!token) throw new Error('Bạn cần đăng nhập lại.');
  const response = await fetch(`${API_BASE_URL}/speech/synthesize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text, lang }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
  });
  if (!response.ok) throw new Error(`Không tạo được giọng nói (${response.status}).`);
  const file = new File(Paths.cache, `buddy-speech-${Date.now()}-${speechFileSequence++}.mp3`);
  await file.create({ intermediates: true, overwrite: true });
  await file.write(new Uint8Array(await response.arrayBuffer()));
  return file.uri;
}
