import { redis } from '../config/redis';
import { logger } from '../config/logger';
import { AppError } from '../utils/AppError';

/**
 * Per-account brute-force lockout, layered on top of the IP-based
 * authLimiter. The IP limiter alone is bypassed by an attacker rotating
 * exit IPs; locking the *target account* on top of that means a wordlist
 * attack against `victim@bank.com` trips after a small number of failures
 * regardless of where it's coming from.
 *
 * Counters live in Redis with a sliding TTL — every failed attempt resets
 * the window so an attacker can't pace themselves under it. A successful
 * login clears the counter immediately so a legitimate user fat-fingering
 * their password three times then logging in correctly doesn't re-arm
 * the lockout against themselves.
 *
 * If Redis is unreachable we fail-open (let the authLimiter and bcrypt
 * cost carry the load) rather than blocking every login attempt.
 */

const KEY = (email: string) => `tb:login:fail:${email.toLowerCase()}`;
const MAX_ATTEMPTS = 8;
const WINDOW_SECONDS = 15 * 60; // 15 min sliding window

export async function assertNotLockedOut(email: string): Promise<void> {
  try {
    const raw = await redis.get(KEY(email));
    const count = raw ? Number(raw) : 0;
    if (count >= MAX_ATTEMPTS) {
      // Same generic 401 wording as the password-mismatch path, so this
      // doesn't *itself* become an enumeration oracle ("user exists, has
      // been locked out"). Status 429 would also leak; we 401 generically.
      throw AppError.unauthorized('Invalid credentials');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.warn({ err: (err as Error).message }, 'login lockout check failed; failing open');
  }
}

export async function recordFailure(email: string): Promise<void> {
  try {
    const key = KEY(email);
    const next = await redis.incr(key);
    // refresh TTL on every failure → sliding window
    await redis.expire(key, WINDOW_SECONDS);
    if (next >= MAX_ATTEMPTS) {
      logger.warn({ email: email.toLowerCase(), next }, 'account locked out');
    }
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'login lockout record failed');
  }
}

export async function clearFailures(email: string): Promise<void> {
  try {
    await redis.del(KEY(email));
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'login lockout clear failed');
  }
}
