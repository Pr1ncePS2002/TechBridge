import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env';
import * as authService from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

const REFRESH_COOKIE = 'tb_refresh';

const isProd = env.NODE_ENV === 'production';

// Production: front-end and API typically live on different registrable
// domains (e.g. *.up.railway.app — each subdomain is its own eTLD+1 per the
// public suffix list, so siblings count as cross-site). The browser will
// drop a SameSite=Strict cookie on those XHRs entirely. SameSite=None+Secure
// is the only combination that survives the cross-site refresh round-trip,
// and we only flip it under HTTPS where Secure is honoured.
//
// Dev: same-origin (Vite proxy on localhost:5173 → :8080) so Strict is fine
// and gives us the strongest CSRF posture for free.
const refreshCookieOptions = (expiresAt: Date): CookieOptions => ({
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'strict',
  expires: expiresAt,
  path: '/api/auth',
});

// Match the set-cookie attributes — Chrome (since 104) requires SameSite +
// Secure to match on the clear, otherwise the deletion is ignored and the
// stale cookie sticks around until expiry.
const clearCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'strict',
  path: '/api/auth',
};

const deviceFrom = (req: Request) => ({
  userAgent: req.headers['user-agent'],
  ipAddress: req.ip,
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body, deviceFrom(req));

  // Same status, same envelope shape, regardless of whether the email was
  // actually new or already taken — see auth.service.register's docstring.
  // The discriminator is the *presence* of `accessToken`: the FE treats
  // a missing token as "fall through to /login" rather than auto-signing
  // the user in. An attacker learns "request was accepted" and nothing else.
  if (result.kind === 'created') {
    res
      .cookie(REFRESH_COOKIE, result.auth.refreshToken, refreshCookieOptions(result.auth.refreshExpiresAt))
      .status(201)
      .json({ accessToken: result.auth.accessToken, user: result.auth.user });
    return;
  }
  res.status(201).json({
    pending: true,
    message: 'Account submitted. Sign in to continue.',
  });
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
  res.clearCookie(REFRESH_COOKIE, clearCookieOptions).status(204).send();
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized();
  const user = await authService.getMe(req.user.id);
  res.json({ user });
});
