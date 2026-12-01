import { createContext, useContext, useEffect, useMemo, useState, useCallback, type ReactNode } from 'react';
import { readToken, removeToken, request, subscribeSessionExpired, writeToken } from '@/services/api';

export interface AuthUser {
  id: number;
  name: string;
  avatar_url?: string | null;
  email: string;
  xp: number;
  streak: number;
}

interface RegistrationChallenge {
  email: string;
  expires_in_seconds: number;
  resend_after_seconds: number;
  dev_code?: string;
}

interface AuthSession {
  token: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  startRegistration: (name: string, email: string, password: string) => Promise<RegistrationChallenge>;
  verifyRegistration: (email: string, code: string) => Promise<AuthUser>;
  resendRegistrationOtp: (email: string) => Promise<RegistrationChallenge>;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  getCurrentUser: () => Promise<AuthUser | null>;
  updateProfile: (name: string, email: string) => Promise<AuthUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const savedToken = await readToken();
      if (savedToken) {
        try {
          const data = await request<{ user: AuthUser }>('/auth/me', {}, savedToken);
          if (mounted) {
            setToken(savedToken);
            setUser(data.user);
          }
        } catch {
          await removeToken();
        }
      }
      if (mounted) setIsLoading(false);
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => subscribeSessionExpired(() => {
    setToken(null);
    setUser(null);
  }), []);

  const saveSession = useCallback(async (data: AuthSession): Promise<AuthUser> => {
    await writeToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    return saveSession(await request<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, null));
  }, [saveSession]);

  const startRegistration = useCallback((name: string, email: string, password: string) => {
    return request<RegistrationChallenge>('/auth/register/start', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }, null);
  }, []);

  const verifyRegistration = useCallback(async (email: string, code: string): Promise<AuthUser> => {
    return saveSession(await request<AuthSession>('/auth/register/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }, null));
  }, [saveSession]);

  const resendRegistrationOtp = useCallback((email: string) => {
    return request<RegistrationChallenge>('/auth/register/resend', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, null);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await removeToken();
    setToken(null);
    setUser(null);
  }, []);

  const getCurrentUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!token) return null;
    const data = await request<{ user: AuthUser }>('/auth/me', {}, token);
    setUser(data.user);
    return data.user;
  }, [token]);

  const updateProfile = useCallback(async (name: string, email: string): Promise<AuthUser> => {
    const data = await request<{ user: AuthUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, email }),
    });
    setUser(data.user);
    return data.user;
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string): Promise<void> => {
    await request<{ message: string }>('/auth/password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }, []);

  const value = useMemo(() => ({
    user,
    token,
    isLoading,
    startRegistration,
    verifyRegistration,
    resendRegistrationOtp,
    login,
    logout,
    getCurrentUser,
    updateProfile,
    changePassword,
  }), [user, token, isLoading, startRegistration, verifyRegistration, resendRegistrationOtp, login, logout, getCurrentUser, updateProfile, changePassword]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
