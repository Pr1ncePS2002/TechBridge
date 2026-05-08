import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

// Per-user keys when authenticated, IP otherwise. The default key
// (just IP) makes shared NATs collide, which is fine for auth (you
// want abuse-from-one-network to throttle) but bad for transaction
// endpoints (a coffee shop's worth of users would share a quota).
const perUserOrIp = (req: Request) => req.user?.id ?? req.ip ?? 'unknown';

const reject = () => {
  throw AppError.tooMany();
};

const isProd = env.NODE_ENV === 'production';

// Spec values (production):
//   auth:        5  / 15 min
//   transactions: 100 / hour
//   analytics:   50 / hour
//   ai:          3  / hour — tight guardrail to protect the API key during testing
//   default:     300 / 15 min for everything else (catch-all)
//
// In development we bump every bucket ~10x so iterating doesn't trip
// the limiter mid-debug. Production keeps the spec values.

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: isProd ? 5 : 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // ip only — pre-auth, req.user doesn't exist yet
  handler: reject,
});

export const transactionsLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: 100,
  keyGenerator: perUserOrIp,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: reject,
});

export const analyticsLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: 50,
  keyGenerator: perUserOrIp,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: reject,
});

// AI is the one limiter we keep tight in dev too — Gemini's free tier is
// a shared per-key quota, so a runaway test loop would burn through the
// daily budget for everyone. 3/hour matches the spec.
export const aiLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: 3,
  keyGenerator: perUserOrIp,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: reject,
});

export const defaultLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 300,
  keyGenerator: perUserOrIp,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: reject,
});
