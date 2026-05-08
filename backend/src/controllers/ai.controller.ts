import type { Request, Response } from 'express';
import * as aiService from '../services/ai.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { prisma } from '../config/prisma';

export const chat = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { name: true },
  });
  if (!user) throw AppError.unauthorized('User no longer exists');

  const { answer, cached } = await aiService.chat(req.user.id, user.name, req.body.message);
  res.json({ answer, cached });
});

export const getHistory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const messages = await aiService.getHistory(req.user.id);
  res.json({ messages });
});

export const deleteHistory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  await aiService.clearHistory(req.user.id);
  res.json({ ok: true });
});
