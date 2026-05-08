import type { Request, Response } from 'express';
import * as categoriesService from '../services/categories.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { withCachedJson } from '../services/cache.service';

const CATEGORIES_TTL_SECONDS = 60 * 60; // 1h per spec

export const list = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const userId = req.user.id;

  const data = await withCachedJson(`categories:user:${userId}`, CATEGORIES_TTL_SECONDS, () =>
    categoriesService.listForUser(userId),
  );
  res.json({ items: data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const created = await categoriesService.create(req.user.id, req.body);
  res.status(201).json(created);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const updated = await categoriesService.update(req.user.id, req.params.id, req.body);
  res.json(updated);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  await categoriesService.remove(req.user.id, req.params.id);
  res.status(204).send();
});
