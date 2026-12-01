import { runtime } from './runtime';

let user: unknown = runtime.user;

export const authStorage = {
  getToken: () => runtime.token || null,
  setToken: (token: string) => { runtime.token = token; },
  getUser: () => user,
  setUser: (next: unknown) => { user = next; },
  clear: () => {
    runtime.token = '';
    user = null;
  },
};
