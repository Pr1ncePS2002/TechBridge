import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { hashPassword, verifyPassword } from '../utils/password';
import {
  generateRefreshToken,
  hashRefreshToken,
  parseDurationMs,
  signAccessToken,
  type AccessTokenClaims,
} from '../utils/jwt';
import type { LoginInput, RegisterInput } from '../validators/auth.schemas';
import { assertNotLockedOut, clearFailures, recordFailure } from './loginAttempts.service';

// Precomputed *valid* bcrypt hash used as the comparand when the email
// doesn't exist, so the cost-12 work runs and login response time stays
// flat regardless of whether the account exists.
//
// The previous literal — '$2b$12$invalid…' — was the wrong length and used
// chars outside bcrypt's base64 alphabet, so bcrypt.compare short-circuited
// in microseconds and the user-enumeration timing channel stayed open. We
// hash a random secret at boot; the value doesn't matter, only the shape
// and the cost do. ~250ms once per process at cost 12.
const DUMMY_PW_HASH = bcrypt.hashSync(
  crypto.randomBytes(32).toString('hex'),
  env.BCRYPT_COST,
);

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: { id: string; email: string; name: string; role: AccessTokenClaims['role'] };
}

interface DeviceContext {
  userAgent?: string;
  ipAddress?: string;
}

const refreshTtlMs = () => parseDurationMs(env.JWT_REFRESH_TTL);

async function issueTokensFor(
  user: { id: string; email: string; name: string; role: AccessTokenClaims['role'] },
  device: DeviceContext,
): Promise<AuthResult> {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  const { raw, hash } = generateRefreshToken();
  const expiresAt = new Date(Date.now() + refreshTtlMs());

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hash,
      expiresAt,
      userAgent: device.userAgent?.slice(0, 255),
      ipAddress: device.ipAddress?.slice(0, 64),
    },
  });

  return { accessToken, refreshToken: raw, refreshExpiresAt: expiresAt, user };
}

export type RegisterResult =
  | { kind: 'created'; auth: AuthResult }
  | { kind: 'pending' }; // duplicate-email path — wire-indistinguishable from `created` upstream

/**
 * Registration is one of the few paths in the app that *creates* identity,
 * which means it can also *confirm* identity by accident. The previous
 * implementation threw a 409 with "Email already registered" on duplicate,
 * which let an attacker iterate a wordlist and learn exactly who has an
 * account here — for a finance app, "is this user one of ours" is itself
 * sensitive (CWE-204 Observable Response Discrepancy).
 *
 * We now split the two branches at the service layer:
 *   - new email   → create row, issue tokens, return { kind: 'created' }.
 *   - duplicate   → run an equivalent-cost bcrypt hash so timing matches,
 *                   skip the DB write, return { kind: 'pending' }.
 *
 * The controller upstream maps both to the *same* HTTP status and response
 * shape (sans the access token / cookie on the duplicate path). The attacker
 * cannot tell the two apart from the response; the legitimate already-
 * registered user can simply sign in via the normal login flow. The only
 * UX cost is that genuine new users land on the login page rather than a
 * pre-authenticated dashboard — a fair price for not leaking who banks here.
 */
export async function register(input: RegisterInput, device: DeviceContext): Promise<RegisterResult> {
  // Hash the password unconditionally up-front. Both branches below
  // perform exactly one bcrypt of the input, so the response time stops
  // depending on whether the email is taken.
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: { email: input.email.toLowerCase(), name: input.name, passwordHash },
      select: { id: true, email: true, name: true, role: true },
    });
    return { kind: 'created', auth: await issueTokensFor(user, device) };
  } catch (err) {
    // P2002 = unique constraint violation; only one unique field on User (email)
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      // Silently swallow the duplicate. The legitimate user already has
      // an account; the attacker learns nothing they didn't already know.
      return { kind: 'pending' };
    }
    throw err;
  }
}

export async function login(input: LoginInput, device: DeviceContext): Promise<AuthResult> {
  // Per-account lockout layered on top of the IP-based authLimiter. The
  // IP limiter alone is bypassed by an attacker rotating exit IPs; the
  // account counter trips regardless of source IP. Throws the same
  // generic 401 as a real password mismatch so the lockout can't be used
  // as a "is this email registered?" oracle.
  await assertNotLockedOut(input.email);

  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    select: { id: true, email: true, name: true, role: true, passwordHash: true, isActive: true },
  });

  // generic message — leaking "no such user" lets attackers enumerate accounts
  const invalid = AppError.unauthorized('Invalid credentials');

  if (!user) {
    // run a real bcrypt compare against a precomputed hash so the cost-12
    // work happens whether or not the email is registered — defeats the
    // ~250ms-vs-5ms enumeration channel the malformed literal here used to
    // leak in spite of its docstring.
    await verifyPassword(input.password, DUMMY_PW_HASH);
    // Record the failure even on missing-email: otherwise an attacker
    // probing a wordlist can distinguish "lockout-armed" emails from
    // "never-armed" emails by probing repeatedly.
    await recordFailure(input.email);
    throw invalid;
  }
  if (!user.isActive) throw AppError.forbidden('Account disabled');

  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    await recordFailure(input.email);
    throw invalid;
  }

  // success — clear the counter so a user who fat-fingered a few times
  // then got it right doesn't stay near the lockout threshold.
  await clearFailures(input.email);

  return issueTokensFor(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    device,
  );
}

export async function refreshSession(rawToken: string, device: DeviceContext): Promise<AuthResult> {
  const tokenHash = hashRefreshToken(rawToken);

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, email: true, name: true, role: true, isActive: true } } },
  });

  if (!stored) throw AppError.unauthorized('Invalid refresh token');

  // replay detection: if the FE presents an already-rotated token, somebody
  // captured it. Wipe every active session for that user as a precaution.
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw AppError.unauthorized('Refresh token already used');
  }

  if (stored.expiresAt < new Date()) throw AppError.unauthorized('Refresh token expired');
  if (!stored.user.isActive) throw AppError.forbidden('Account disabled');

  // Atomic rotate. Two parallel /auth/refresh calls with the same valid
  // token previously both passed the `revokedAt` gate above and double-
  // issued tokens (the read-then-update was non-transactional). The
  // conditional updateMany makes Postgres serialise the rotation: exactly
  // one caller flips revokedAt from null → now and gets count=1; the
  // loser sees count=0 and 401s, which is the correct outcome for a
  // replay-or-race scenario.
  const { count } = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count !== 1) throw AppError.unauthorized('Refresh token already used');

  return issueTokensFor(
    {
      id: stored.user.id,
      email: stored.user.email,
      name: stored.user.name,
      role: stored.user.role,
    },
    device,
  );
}

export async function logout(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return; // idempotent — logging out without a cookie is fine
  const tokenHash = hashRefreshToken(rawToken);
  await prisma.refreshToken
    .update({ where: { tokenHash }, data: { revokedAt: new Date() } })
    // P2025 (record not found) is fine here — logout shouldn't fail the user
    .catch(() => undefined);
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });
  if (!user) throw AppError.notFound('User no longer exists');
  return user;
}
