import type { Request, Response } from 'express';
import * as analyticsService from '../services/analytics.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { withCachedJson } from '../services/cache.service';

const ANALYTICS_TTL_SECONDS = 15 * 60; // 15min per spec

const parsePeriod = (req: Request) => {
  const now = new Date();
  const year = req.query.year ? Number(req.query.year) : now.getFullYear();
  const month = req.query.month ? Number(req.query.month) : now.getMonth() + 1;
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw AppError.badRequest('year out of range');
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw AppError.badRequest('month must be 1-12');
  }
  return { year, month };
};

const parseYear = (req: Request) => {
  const now = new Date();
  const year = req.query.year ? Number(req.query.year) : now.getFullYear();
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw AppError.badRequest('year out of range');
  }
  return year;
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
