import type { Request, Response } from 'express';
import * as usersService from '../services/users.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const items = await usersService.listAll(req.query as never);
  res.json({ items });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const updated = await usersService.update(req.params.id, req.user.id, req.body);
  res.json(updated);
});
