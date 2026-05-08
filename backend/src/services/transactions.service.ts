import { Prisma, type Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { sanitizeText } from '../utils/sanitize';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  UpdateTransactionInput,
} from '../validators/transactions.schemas';
import { invalidateAnalyticsCache } from './cache.service';

const DEFAULT_INCLUDE = {
  category: { select: { id: true, name: true, icon: true, color: true, isSystem: true } },
} as const;

/**
 * Cursor pagination: callers send back the last seen `id` and we look up
 * the next page using a (date, id) tuple. Skipping by offset would re-scan
 * earlier rows on every page; this stays O(limit) regardless of position.
 */
export async function list(userId: string, q: ListTransactionsQuery) {
  const where: Prisma.TransactionWhereInput = {
    userId,
    deletedAt: null,
    ...(q.type ? { type: q.type } : {}),
    ...(q.categoryId ? { categoryId: q.categoryId } : {}),
    ...(q.search
      ? { description: { contains: q.search, mode: 'insensitive' as const } }
      : {}),
    ...(q.from || q.to
      ? {
          date: {
            ...(q.from ? { gte: q.from } : {}),
            ...(q.to ? { lte: q.to } : {}),
          },
        }
      : {}),
  };

  // fetch one extra row to know whether there's another page without a count()
  const rows = await prisma.transaction.findMany({
    where,
    include: DEFAULT_INCLUDE,
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: q.limit + 1,
    ...(q.cursor ? { skip: 1, cursor: { id: q.cursor } } : {}),
  });

  const hasMore = rows.length > q.limit;
  const items = hasMore ? rows.slice(0, q.limit) : rows;
  const nextCursor = hasMore ? items[items.length - 1].id : null;

  return { items, nextCursor, hasMore };
}

export async function getById(userId: string, id: string, role: Role) {
  const tx = await prisma.transaction.findUnique({ where: { id }, include: DEFAULT_INCLUDE });
  if (!tx || tx.deletedAt) throw AppError.notFound('Transaction not found');
  // admins see everything; everyone else only their own
  if (role !== 'ADMIN' && tx.userId !== userId) throw AppError.forbidden();
  return tx;
}

async function ensureCategoryUsable(userId: string, categoryId: string) {
  const cat = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!cat) throw AppError.badRequest('Unknown category');
  // user can use system categories or their own; not another user's
  if (!cat.isSystem && cat.userId && cat.userId !== userId) {
    throw AppError.forbidden('Cannot use another user\'s category');
  }
}

export async function create(userId: string, input: CreateTransactionInput) {
  await ensureCategoryUsable(userId, input.categoryId);

  const created = await prisma.transaction.create({
    data: {
      userId,
      categoryId: input.categoryId,
      type: input.type,
      amount: new Prisma.Decimal(input.amount),
      currency: input.currency ?? 'USD',
      description: sanitizeText(input.description ?? ''),
      date: input.date,
    },
    include: DEFAULT_INCLUDE,
  });

  await invalidateAnalyticsCache(userId);
  return created;
}

export async function update(
  userId: string,
  id: string,
  role: Role,
  input: UpdateTransactionInput,
) {
  const existing = await prisma.transaction.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw AppError.notFound('Transaction not found');
  if (role !== 'ADMIN' && existing.userId !== userId) throw AppError.forbidden();

  if (input.categoryId) await ensureCategoryUsable(existing.userId, input.categoryId);

  const data: Prisma.TransactionUpdateInput = {};
  if (input.type !== undefined) data.type = input.type;
  if (input.amount !== undefined) data.amount = new Prisma.Decimal(input.amount);
  if (input.categoryId !== undefined) data.category = { connect: { id: input.categoryId } };
  if (input.currency !== undefined) data.currency = input.currency;
  if (input.description !== undefined) data.description = sanitizeText(input.description);
  if (input.date !== undefined) data.date = input.date;

  const updated = await prisma.transaction.update({
    where: { id },
    data,
    include: DEFAULT_INCLUDE,
  });
  await invalidateAnalyticsCache(existing.userId);
  return updated;
}

export async function softDelete(userId: string, id: string, role: Role) {
  const existing = await prisma.transaction.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw AppError.notFound('Transaction not found');
  if (role !== 'ADMIN' && existing.userId !== userId) throw AppError.forbidden();

  await prisma.transaction.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  await invalidateAnalyticsCache(existing.userId);
}
