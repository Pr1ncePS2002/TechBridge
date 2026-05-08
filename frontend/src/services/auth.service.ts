import { api, setAccessToken } from './api';
import type { User } from '@/types';

interface AuthResponse {
  accessToken: string;
  user: User;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
  setAccessToken(data.accessToken);
  return data;
}

export async function register(email: string, password: string, name: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/register', { email, password, name });
  setAccessToken(data.accessToken);
  return data;
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout');
  } finally {
    setAccessToken(null);
  }
}

// best-effort — used on app boot to restore a session via the refresh cookie.
// failure is expected (first visit, or cookie expired) and shouldn't surface.
//
// Single-flighted on a module-level promise: React StrictMode double-fires
// effects in dev, and a second parallel /auth/refresh would present the
// already-rotated cookie, which the backend correctly treats as a replay
// attack and would respond by revoking every session for the user.
let restoreInFlight: Promise<AuthResponse | null> | null = null;

export function tryRestoreSession(): Promise<AuthResponse | null> {
  if (restoreInFlight) return restoreInFlight;

  restoreInFlight = (async () => {
    try {
      const { data } = await api.post<AuthResponse>('/auth/refresh');
      setAccessToken(data.accessToken);
      return data;
    } catch {
      return null;
    }
  })();

  // clear shortly after so a deliberate second restore (e.g. after explicit
  // logout-then-login) isn't blocked. 100ms is comfortably longer than
  // StrictMode's double-mount window
  void restoreInFlight.finally(() => {
    setTimeout(() => {
      restoreInFlight = null;
    }, 100);
  });

  return restoreInFlight;
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<{ user: User }>('/auth/me');
  return data.user;
}
