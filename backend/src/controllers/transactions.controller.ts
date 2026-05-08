import type { Request, Response } from 'express';
import * as txService from '../services/transactions.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

export const list = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  // listing is intentionally not cached — too many filter combinations
  // make cache keys explode and TanStack Query already handles client cache
  const result = await txService.list(req.user.id, req.query as never);
  res.json(result);
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const tx = await txService.getById(req.user.id, req.params.id, req.user.role);
  res.json(tx);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const created = await txService.create(req.user.id, req.body);
  res.status(201).json(created);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const updated = await txService.update(req.user.id, req.params.id, req.user.role, req.body);
  res.json(updated);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  await txService.softDelete(req.user.id, req.params.id, req.user.role);
  res.status(204).send();
});
