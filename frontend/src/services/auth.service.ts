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
export async function tryRestoreSession(): Promise<AuthResponse | null> {
  try {
    const { data } = await api.post<AuthResponse>('/auth/refresh');
    setAccessToken(data.accessToken);
    return data;
  } catch {
    return null;
  }
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<{ user: User }>('/auth/me');
  return data.user;
}
