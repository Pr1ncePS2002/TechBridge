import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';
import { logger } from '../config/logger';

// The previous version echoed `req.originalUrl` straight into the response
// body. Reflected paths in JSON responses are the kind of thing scanners
// flag as XSS-shaped (mitigated by application/json, but still noise) and
// they're a free reflection sink if a future change ever pipes the error
// payload into HTML/log dashboards. Log the URL, don't return it.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  logger.debug({ method: req.method, url: req.originalUrl }, '404');
  next(AppError.notFound('Route not found'));
};
