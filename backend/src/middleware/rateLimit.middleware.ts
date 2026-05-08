import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { AppError } from '../utils/AppError';

// Per-user keys when authenticated, IP otherwise. The default key
// (just IP) makes shared NATs collide, which is fine for auth (you
// want abuse-from-one-network to throttle) but bad for transaction
// endpoints (a coffee shop's worth of users would share a quota).
const perUserOrIp = (req: Request) => req.user?.id ?? req.ip ?? 'unknown';

const reject = () => {
  throw AppError.tooMany();
};

// Spec values:
//   auth:        5  / 15 min
//   transactions: 100 / hour
//   analytics:   50 / hour
//   ai:          20 / hour (free-tier guardrail, not just abuse defence)
//   default:     300 / 15 min for everything else (catch-all)

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 5,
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

export const aiLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: 20,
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
