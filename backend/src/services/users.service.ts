import { Prisma } from '@prisma/client';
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
  // can't disable yourself — easy to do by accident, hard to undo
  if (id === requesterId && input.isActive === false) {
    throw AppError.badRequest('Use a different admin account to disable this one');
  }

  // The "at least one active admin remaining" check + the user.update used
  // to live in two unrelated round-trips (TOCTOU). Two simultaneous demote-
  // last-admin calls could both observe `otherAdmins >= 1` and proceed,
  // leaving the table with zero active admins and the system locked out.
  //
  // Wrapping both in a Serializable transaction makes Postgres replay one
  // of the writers if it observed an inconsistent snapshot — the loser
  // gets P2034 (serialization failure) and we surface it as a 409 retry
  // hint, which is the correct UX (try again).
  try {
    return await prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({ where: { id } });
        if (!target) throw AppError.notFound('User not found');

        const wouldDropFromAdmin =
          target.role === 'ADMIN' &&
          ((input.role !== undefined && input.role !== 'ADMIN') || input.isActive === false);

        if (wouldDropFromAdmin) {
          const otherAdmins = await tx.user.count({
            where: { role: 'ADMIN', isActive: true, id: { not: id } },
          });
          if (otherAdmins === 0) {
            throw AppError.conflict('At least one active admin must remain');
          }
        }

        // role changes invalidate the access JWT only on next refresh, so
        // we also revoke every refresh token to force a clean re-login.
        // Inside the same tx so a rollback undoes the revocation cleanly.
        if (input.role !== undefined && input.role !== target.role) {
          await tx.refreshToken.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }

        return tx.user.update({
          where: { id },
          data: {
            ...(input.role !== undefined ? { role: input.role } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: SAFE_FIELDS,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
      // serialization failure — another admin update beat us to the punch
      throw AppError.conflict('Conflicting admin update — try again');
    }
    throw err;
  }
}
