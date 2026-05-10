import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authService from '@/services/auth.service';
import { setAuthFailureHandler } from '@/services/api';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  status: 'loading' | 'authenticated' | 'unauthenticated';
  canEdit: boolean;
  login: (email: string, password: string) => Promise<void>;
  // Register returns whether a session was actually created. The duplicate-
  // email path returns 'pending' to avoid confirming the email exists; the
  // form layer is expected to bounce 'pending' to the login screen.
  register: (email: string, password: string, name: string) => Promise<'created' | 'pending'>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');

  // boot — try to restore via the refresh cookie. Most visitors will be
  // unauthenticated; the call is short and we want to avoid a flash of
  // "please log in" for returning users.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const restored = await authService.tryRestoreSession();
      if (cancelled) return;
      if (restored) {
        setUser(restored.user);
        setStatus('authenticated');
      } else {
        setStatus('unauthenticated');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // axios calls this when a refresh cycle ultimately fails — usually means
  // the refresh cookie was wiped or expired. Drop the user back to login.
  useEffect(() => {
    setAuthFailureHandler(() => {
      setUser(null);
      setStatus('unauthenticated');
    });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { user } = await authService.login(email, password);
    setUser(user);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (email: string, password: string, name: string) => {
    const result = await authService.register(email, password, name);
    if (result.kind === 'created') {
      setUser(result.auth.user);
      setStatus('authenticated');
      return 'created' as const;
    }
    // pending = duplicate-email branch on the server. We have no session,
    // so leave auth state untouched and let the form route to /login.
    return 'pending' as const;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      canEdit: user?.role !== 'READ_ONLY',
      login,
      register,
      logout,
    }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
