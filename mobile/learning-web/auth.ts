import { runtime } from './runtime';

async function refreshUser() {}

export function useAuth() {
  return { token: runtime.token, user: runtime.user, refreshUser };
}
