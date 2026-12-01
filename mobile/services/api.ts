import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { fetch as fetchStream } from 'expo/fetch';

const TOKEN_KEY = 'english-learning.auth-token';
const WEB_TOKEN_KEY = 'englearn_token';
let inMemoryWebToken: string | null = null;

export const SESSION_EXPIRED_EVENT = 'englearn:session-expired';

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function subscribeSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => { sessionExpiredListeners.delete(listener); };
}

function notifySessionExpired(): void {
  sessionExpiredListeners.forEach((listener) => listener());
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
}

function readWebToken(): string | null {
  try {
    return globalThis.localStorage?.getItem(WEB_TOKEN_KEY) ?? inMemoryWebToken;
  } catch {
    return inMemoryWebToken;
  }
}

function writeWebToken(token: string | null): void {
  inMemoryWebToken = token;
  try {
    if (token) globalThis.localStorage?.setItem(WEB_TOKEN_KEY, token);
    else globalThis.localStorage?.removeItem(WEB_TOKEN_KEY);
  } catch {
    // localStorage may be unavailable (SSR/private mode); the in-memory token still works.
  }
}

const PUBLIC_PATHS = [
  /^\/auth\/login(?:\?|$)/,
  /^\/auth\/register(?:\/|\?|$)/,
  /^\/auth\/google(?:\?|$)/,
  /^\/auth\/facebook(?:\?|$)/,
  /^\/auth\/providers(?:\?|$)/,
  /^\/demo\/video(?:\?|$)/,
  /^\/speech\/(?:status|models)(?:\?|$)/,
];

function isPublicPath(path: string): boolean {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return PUBLIC_PATHS.some((pattern) => pattern.test(normalized));
}

export function getApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    return `http://${host}:3000/api`;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000/api';
  }
  return 'http://localhost:3000/api';
}

export const API_BASE_URL = getApiBaseUrl();

export function getSocketBaseUrl(): string {
  return API_BASE_URL.replace(/\/api\/?$/, '');
}

export async function readToken(): Promise<string | null> {
  if (Platform.OS === 'web') return readWebToken();
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function writeToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    writeWebToken(token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function removeToken(): Promise<void> {
  if (Platform.OS === 'web') {
    writeWebToken(null);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function expireSession(token: string | null): Promise<void> {
  if (!token || await readToken() !== token) return;
  await removeToken();
  notifySessionExpired();
}

export interface ApiEnvelope<T> {
  success: true;
  data: T;
}

export interface ApiError {
  message?: string;
  errors?: string[];
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
  tokenOverride?: string | null,
  alternate?: { contentType: string; read: (response: Response) => Promise<T> },
): Promise<T> {
  const token = tokenOverride !== undefined ? tokenOverride : await readToken();
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  let response: Response;
  try {
    const fetcher = alternate ? fetchStream : fetch;
    response = await fetcher(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (fetchError) {
    console.warn(`[API] Request failed at ${url}:`, fetchError);
    throw new Error(`Cannot reach the server at ${API_BASE_URL}. Check your connection or backend status.`);
  }

  if (response.ok && alternate && response.headers.get('content-type')?.startsWith(alternate.contentType)) {
    return alternate.read(response);
  }
  let body: ApiEnvelope<T> | ApiError;
  try {
    body = (await response.json()) as ApiEnvelope<T> | ApiError;
  } catch {
    if (response.status === 401 && !isPublicPath(path)) await expireSession(token);
    throw new Error(`Invalid server response (${response.status})`);
  }

  if (!response.ok || !('success' in body)) {
    const apiError = body as ApiError;
    if (response.status === 401 && !isPublicPath(path)
      && apiError.message !== 'Your current password is incorrect.') {
      await expireSession(token);
    }
    const detail = apiError.errors?.length ? ` ${apiError.errors.join(' ')}` : '';
    throw new Error(`${apiError.message || 'Request failed.'}${detail}`);
  }

  return body.data;
}
