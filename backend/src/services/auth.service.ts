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

export async function register(input: RegisterInput, device: DeviceContext): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: { email: input.email.toLowerCase(), name: input.name, passwordHash },
      select: { id: true, email: true, name: true, role: true },
    });
    return issueTokensFor(user, device);
  } catch (err) {
    // P2002 = unique constraint violation; only one unique field on User (email)
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw AppError.conflict('Email already registered');
    }
    throw err;
  }
}

export async function login(input: LoginInput, device: DeviceContext): Promise<AuthResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    select: { id: true, email: true, name: true, role: true, passwordHash: true, isActive: true },
  });

  // generic message — leaking "no such user" lets attackers enumerate accounts
  const invalid = AppError.unauthorized('Invalid credentials');

  if (!user) {
    // still run a hash compare against a dummy to keep response time
    // roughly constant — basic timing-attack mitigation
    await verifyPassword(input.password, '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinvalid');
    throw invalid;
  }
  if (!user.isActive) throw AppError.forbidden('Account disabled');

  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) throw invalid;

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

  // rotate: revoke the presented token, issue a fresh pair
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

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
