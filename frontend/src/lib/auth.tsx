import React, { createContext, useContext, useMemo, useState } from 'react';
import { api } from './api';
import type { AuthSession } from '../types';

const STORAGE_KEY = 'setu_auth_session';

interface AuthContextValue {
  session: AuthSession | null;
  login: (username: string, password: string) => Promise<AuthSession>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.token || parsed.expiresAt <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(loadStoredSession);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      login: async (username: string, password: string) => {
        const res = await api.login(username.trim(), password);
        const next: AuthSession = {
          token: res.token,
          role: res.role,
          organizationId: res.organizationId,
          username: username.trim(),
          expiresAt: Date.now() + res.expiresInSeconds * 1000,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setSession(next);
        return next;
      },
      logout: () => {
        localStorage.removeItem(STORAGE_KEY);
        setSession(null);
      },
    }),
    [session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
