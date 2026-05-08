import type { Request, Response } from 'express';
import * as aiService from '../services/ai.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { prisma } from '../config/prisma';

export const chat = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();

  // pull display name once, not on every cache hit
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { name: true },
  });
  if (!user) throw AppError.unauthorized('User no longer exists');

  const { answer, cached } = await aiService.chat(req.user.id, user.name, req.body.message);
  res.json({ answer, cached });
});
