import type { Request, Response } from 'express';
import * as aiService from '../services/ai.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { prisma } from '../config/prisma';
import { env } from '../config/env';

// Cheap config probe so the frontend can render a "AI disabled" state
// instead of letting the user fire off a chat that will 501. Auth-gated
// because /ai/* is auth-gated; no auth burden in practice since the chat
// drawer is only mounted post-login.
export const status = (_req: Request, res: Response) => {
  res.json({ enabled: Boolean(env.GEMINI_API_KEY) });
};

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
