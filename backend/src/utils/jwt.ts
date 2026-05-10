import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../config/env';

export interface AccessTokenClaims {
  sub: string;
  email: string;
  role: Role;
}

// access tokens are short-lived JWTs the FE attaches as a Bearer header.
// refresh tokens are opaque random strings stored hashed in the DB —
// JWTs would let us skip the DB lookup but rule out server-side revocation.

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign(claims, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
    algorithm: 'HS256',
  } as SignOptions);
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  // verify throws on expiry / signature mismatch; caller catches and 401s
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  if (typeof decoded === 'string') throw new Error('unexpected string payload');
  return decoded as AccessTokenClaims;
}

// raw refresh token: 48 random bytes hex-encoded (96 hex chars, 384 bits of
// entropy — well past brute-force range). Sent only as an httpOnly cookie,
// never rendered or logged.
//
// The DB stores HMAC-SHA-256(raw, JWT_REFRESH_SECRET) instead of plain
// SHA-256(raw). A snapshot of the RefreshToken table — backup leak,
// read-only SQLi, accidental dump in a support ticket — is now useless to
// an attacker on its own; they would also need the server-side secret to
// forge a working tokenHash. The secret was previously a required-but-
// unreferenced env variable; it now actually does something.
//
// Rolling JWT_REFRESH_SECRET intentionally invalidates every active session
// (no row's hash will match any presented token), which is the desired
// emergency-revocation lever.
export function generateRefreshToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(48).toString('hex');
  const hash = hashRefreshToken(raw);
  return { raw, hash };
}

export function hashRefreshToken(raw: string): string {
  return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(raw).digest('hex');
}

// ms-style duration parser kept tiny — covers the formats we actually use
// in env vars (e.g. "15m", "7d", "30s"). Anything else throws so a typo
// in JWT_REFRESH_TTL doesn't silently fall back to zero.
export function parseDurationMs(input: string): number {
  const m = /^(\d+)\s*(s|m|h|d)$/.exec(input.trim());
  if (!m) throw new Error(`invalid duration: ${input}`);
  const n = Number(m[1]);
  const unit = m[2];
  const mult = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit]!;
  return n * mult;
}
