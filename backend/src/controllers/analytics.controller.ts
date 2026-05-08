import type { Request, Response } from 'express';
import * as analyticsService from '../services/analytics.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { withCachedJson } from '../services/cache.service';

const ANALYTICS_TTL_SECONDS = 15 * 60;

// By the time these helpers run, Zod middleware has already validated and
// coerced req.query values — they are numbers or undefined, never raw strings.
const parsePeriod = (req: Request) => {
  const now = new Date();
  const year = (req.query.year as number | undefined) ?? now.getFullYear();
  const month = (req.query.month as number | undefined) ?? now.getMonth() + 1;
  return { year, month };
};

const parseYear = (req: Request) => {
  const now = new Date();
  return (req.query.year as number | undefined) ?? now.getFullYear();
};

export const summary = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const { year, month } = parsePeriod(req);
  const data = await withCachedJson(
    `analytics:summary:${req.user.id}:${year}-${String(month).padStart(2, '0')}`,
    ANALYTICS_TTL_SECONDS,
    () => analyticsService.summary(req.user!.id, year, month),
  );
  res.json(data);
});

export const byCategory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const { year, month } = parsePeriod(req);
  const data = await withCachedJson(
    `analytics:by-category:${req.user.id}:${year}-${String(month).padStart(2, '0')}`,
    ANALYTICS_TTL_SECONDS,
    () => analyticsService.byCategory(req.user!.id, year, month),
  );
  res.json(data);
});

export const monthlyTrend = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const year = parseYear(req);
  const data = await withCachedJson(
    `analytics:monthly-trend:${req.user.id}:${year}`,
    ANALYTICS_TTL_SECONDS,
    () => analyticsService.monthlyTrend(req.user!.id, year),
  );
  res.json(data);
});

export const incomeVsExpense = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const year = parseYear(req);
  const data = await withCachedJson(
    `analytics:income-vs-expense:${req.user.id}:${year}`,
    ANALYTICS_TTL_SECONDS,
    () => analyticsService.incomeVsExpense(req.user!.id, year),
  );
  res.json(data);
});
