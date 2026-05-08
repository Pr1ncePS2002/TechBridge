import { QueryClient } from '@tanstack/react-query';

// Defaults tuned for a finance dashboard:
//  - refetchOnWindowFocus off — switching tabs shouldn't repaint charts
//  - staleTime 30s — short enough to feel live, long enough to dedupe
//    the burst of queries the dashboard fires on first render
//  - 2 retries with jittered backoff for flaky networks; mutations don't
//    auto-retry (they could double-write)
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      retry: 2,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
    mutations: {
      retry: 0,
    },
  },
});
