import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from '../utils/AppError';

// header form: `Authorization: Bearer <token>`
const BEARER = /^Bearer (.+)$/;

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  const match = header ? BEARER.exec(header) : null;
  if (!match) return next(AppError.unauthorized('Missing access token'));

  try {
    const claims = verifyAccessToken(match[1]);
    req.user = { id: claims.sub, email: claims.email, role: claims.role };
    next();
  } catch {
    // 401 here, not 403 — token is missing/expired, not the wrong scope
    next(AppError.unauthorized('Invalid or expired access token'));
  }
};
