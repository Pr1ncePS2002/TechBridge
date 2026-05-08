import { useQuery } from '@tanstack/react-query';
import * as analytics from '@/services/analytics.service';

// 5min staleTime — backend caches at 15min, this just dedupes the burst
// of queries the dashboard fires when it first mounts
const STALE_MS = 5 * 60_000;

export const useSummary = (year?: number, month?: number) =>
  useQuery({
    queryKey: ['analytics', 'summary', year, month],
    queryFn: () => analytics.fetchSummary({ year, month }),
    staleTime: STALE_MS,
  });

export const useByCategory = (year?: number, month?: number) =>
  useQuery({
    queryKey: ['analytics', 'by-category', year, month],
    queryFn: () => analytics.fetchByCategory({ year, month }),
    staleTime: STALE_MS,
  });

export const useMonthlyTrend = (year?: number) =>
  useQuery({
    queryKey: ['analytics', 'monthly-trend', year],
    queryFn: () => analytics.fetchMonthlyTrend(year),
    staleTime: STALE_MS,
  });

export const useIncomeVsExpense = (year?: number) =>
  useQuery({
    queryKey: ['analytics', 'income-vs-expense', year],
    queryFn: () => analytics.fetchIncomeVsExpense(year),
    staleTime: STALE_MS,
  });
