import { api } from './api';
import type {
  CategoryBreakdown,
  IncomeVsExpense,
  MonthlyTrend,
  SummaryStats,
} from '@/types';

export interface PeriodParams {
  year?: number;
  month?: number;
}

export const fetchSummary = (params: PeriodParams) =>
  api.get<SummaryStats>('/analytics/summary', { params }).then((r) => r.data);

export const fetchByCategory = (params: PeriodParams) =>
  api.get<CategoryBreakdown>('/analytics/by-category', { params }).then((r) => r.data);

export const fetchMonthlyTrend = (year?: number) =>
  api.get<MonthlyTrend>('/analytics/monthly-trend', { params: { year } }).then((r) => r.data);

export const fetchIncomeVsExpense = (year?: number) =>
  api.get<IncomeVsExpense>('/analytics/income-vs-expense', { params: { year } }).then((r) => r.data);
