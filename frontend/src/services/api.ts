import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

const baseURL = import.meta.env.VITE_API_URL ?? '/api';

// Shared instance. withCredentials so the refresh cookie crosses origins
// in production where the FE static and BE service have different domains.
export const api: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 15_000,
});

// Token lives in a closure here, not in localStorage. AuthContext owns the
// canonical state and pushes updates via setAccessToken; this module exists
// because axios interceptors aren't React-aware.
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const getAccessToken = () => accessToken;

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Single-flight refresh: if 12 requests fire and all 401, we should hit
// /auth/refresh once and replay the queue. Without this, the FE would
// race itself and rotate the refresh token N times — every replay after
// the first is treated as a replay attack and nukes the user's sessions.
let refreshPromise: Promise<string | null> | null = null;

const refreshOnce = (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<{ accessToken: string }>(`${baseURL}/auth/refresh`, null, { withCredentials: true })
      .then((r) => {
        setAccessToken(r.data.accessToken);
        return r.data.accessToken;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

type Retryable = InternalAxiosRequestConfig & { _retried?: boolean };

let onAuthFailure: (() => void) | null = null;
export const setAuthFailureHandler = (fn: () => void) => {
  onAuthFailure = fn;
};

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as Retryable | undefined;
    const status = error.response?.status;

    // skip auth retry on the auth endpoints themselves — would recurse
    const isAuthEndpoint = original?.url?.includes('/auth/');

    if (status === 401 && original && !original._retried && !isAuthEndpoint) {
      original._retried = true;
      const fresh = await refreshOnce();
      if (fresh) {
        original.headers = original.headers ?? {};
        (original.headers as Record<string, string>).Authorization = `Bearer ${fresh}`;
        return api(original);
      }
      onAuthFailure?.();
    }

    return Promise.reject(error);
  },
);

// Narrow helper for translating Axios errors to a readable message
export const apiErrorMessage = (err: unknown): string => {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: { message?: string } } | undefined;
    return data?.error?.message ?? err.message;
  }
  return err instanceof Error ? err.message : 'Unknown error';
};
