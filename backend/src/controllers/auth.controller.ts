import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env';
import * as authService from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

const REFRESH_COOKIE = 'tb_refresh';

const refreshCookieOptions = (expiresAt: Date): CookieOptions => ({
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  // strict — finance app, no third-party referrer flow we care about
  sameSite: 'strict',
  expires: expiresAt,
  path: '/api/auth',
});

const deviceFrom = (req: Request) => ({
  userAgent: req.headers['user-agent'],
  ipAddress: req.ip,
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body, deviceFrom(req));
  res
    .cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions(result.refreshExpiresAt))
    .status(201)
    .json({ accessToken: result.accessToken, user: result.user });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body, deviceFrom(req));
  res
    .cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions(result.refreshExpiresAt))
    .json({ accessToken: result.accessToken, user: result.user });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const raw = req.cookies?.[REFRESH_COOKIE];
  if (!raw) throw AppError.unauthorized('Missing refresh token');

  const result = await authService.refreshSession(raw, deviceFrom(req));
  res
    .cookie(REFRESH_COOKIE, result.refreshToken, refreshCookieOptions(result.refreshExpiresAt))
    .json({ accessToken: result.accessToken, user: result.user });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' }).status(204).send();
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const user = await authService.getMe(req.user.id);
  res.json({ user });
});
