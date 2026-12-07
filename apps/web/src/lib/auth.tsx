'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, onUnauthorized, refreshSession, setAccessToken } from './api';
import type { Session } from './types';

type State =
  | { status: 'loading'; session: null }
  | { status: 'anonymous'; session: null }
  | { status: 'authenticated'; session: Session };

interface AuthContextValue {
  state: State;
  login(email: string, password: string): Promise<void>;
  signup(input: {
    name: string;
    businessName: string;
    email: string;
    password: string;
  }): Promise<void>;
  logout(): Promise<void>;
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading', session: null });
  const router = useRouter();
  const queryClient = useQueryClient();

  const apply = useCallback((session: Session | null) => {
    setAccessToken(session?.accessToken ?? null);
    setState(
      session ? { status: 'authenticated', session } : { status: 'anonymous', session: null },
    );
  }, []);

  useEffect(() => {
    refreshSession().then(apply);
    onUnauthorized(() => {
      apply(null);
      router.replace('/entrar');
    });
  }, [apply, router]);

  const value: AuthContextValue = {
    state,
    async login(email, password) {
      apply(await api<Session>('/auth/login', { method: 'POST', body: { email, password } }));
    },
    async signup(input) {
      apply(await api<Session>('/auth/signup', { method: 'POST', body: input }));
    },
    async logout() {
      await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
      apply(null);
      queryClient.clear();
      router.replace('/entrar');
    },
    async refresh() {
      apply(await refreshSession());
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** For pages under /painel, which only render once the session is known. */
export function useSession(): Session {
  const { state } = useAuth();
  if (state.status !== 'authenticated') throw new Error('useSession used outside the dashboard');
  return state.session;
}
