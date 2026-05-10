import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

/**
 * CSRF defense for cookie-bearing endpoints.
 *
 * In production the refresh cookie is `SameSite=None; Secure` because the
 * frontend (e.g. tb-frontend.up.railway.app) and the API live on different
 * registrable domains per the public suffix list. SameSite=None means a
 * malicious cross-site page can still fire credentialed POSTs/DELETEs at us
 * — CORS prevents the attacker from *reading* the response, but the
 * server-side state change (logout, token rotation) has already happened.
 *
 * Modern browsers (Chrome 76+, Firefox 70+, Safari 13+) attach an Origin
 * header to every state-changing request, including non-CORS form submits.
 * We use that as the CSRF token: if the request carries an Origin/Referer,
 * it must match an allow-listed FRONTEND_ORIGIN. If it carries neither,
 * the request isn't from a browser — server-side tooling, supertest,
 * health probes — and we let it through (the value of this check is
 * bounding what a malicious *page* can do, not blocking CLIs that already
 * present valid credentials).
 *
 * Mounted on the cookie-bearing state-changing routes only:
 *   - POST /auth/refresh   (token rotation)
 *   - POST /auth/logout    (session revocation)
 *   - DELETE /ai/history   (state change keyed off the cookie session)
 *
 * Not on /auth/login or /auth/register — those require the password in the
 * body, so a CSRF without it can't do anything useful.
 */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  const origin = (req.headers.origin as string | undefined)
    ?? (req.headers.referer as string | undefined);

  // No Origin/Referer → not a browser navigation. Allow.
  if (!origin) return next();

  const ok = env.FRONTEND_ORIGIN.some(
    (allowed) => origin === allowed || origin.startsWith(allowed + '/'),
  );
  if (!ok) return next(AppError.forbidden('Bad request origin'));
  next();
};
