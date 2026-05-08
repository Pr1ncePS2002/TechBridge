import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import type { ListUsersQuery, UpdateUserInput } from '../validators/users.schemas';

const SAFE_FIELDS = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
  // never select passwordHash here — even leaking the hash is bad form
} as const;

export async function listAll(q: ListUsersQuery) {
  return prisma.user.findMany({
    where: q.search
      ? {
          OR: [
            { email: { contains: q.search, mode: 'insensitive' } },
            { name: { contains: q.search, mode: 'insensitive' } },
          ],
        }
      : undefined,
    select: SAFE_FIELDS,
    orderBy: { createdAt: 'desc' },
    take: q.limit,
  });
}

export async function update(id: string, requesterId: string, input: UpdateUserInput) {
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw AppError.notFound('User not found');

  // an admin demoting themselves is fine, but the lockout footgun isn't.
  // refuse to leave the system with zero admins — happens once and you
  // need a DB shell to recover
  if (
    target.role === 'ADMIN' &&
    (input.role && input.role !== 'ADMIN' || input.isActive === false)
  ) {
    const otherAdmins = await prisma.user.count({
      where: { role: 'ADMIN', isActive: true, id: { not: id } },
    });
    if (otherAdmins === 0) throw AppError.conflict('At least one active admin must remain');
  }

  // can't disable yourself — easy to do by accident, hard to undo
  if (id === requesterId && input.isActive === false) {
    throw AppError.badRequest('Use a different admin account to disable this one');
  }

  // role changes invalidate the access JWT only on next refresh, so we
  // also revoke every refresh token to force a clean re-login. minor UX
  // cost, big upside if the demotion was for cause
  if (input.role !== undefined && input.role !== target.role) {
    await prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return prisma.user.update({
    where: { id },
    data: {
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    select: SAFE_FIELDS,
  });
}
