import type { RequestHandler } from 'express';
import type { Role } from '@prisma/client';
import { AppError } from '../utils/AppError';

/**
 * Factory: requireRoles(Role.ADMIN, Role.USER) returns a middleware that
 * 403s anyone whose role isn't in the allow-list. Must run *after*
 * requireAuth — it assumes req.user is populated.
 *
 * READ_ONLY users pass requireAuth on every endpoint but are blocked here
 * on every mutation route, which is the spec's RBAC model.
 */
export const requireRoles =
  (...allowed: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!allowed.includes(req.user.role)) {
      return next(AppError.forbidden(`Requires one of: ${allowed.join(', ')}`));
    }
    next();
  };
