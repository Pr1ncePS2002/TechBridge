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

interface Actor {
  id: string;
  role: Role;
}

/**
 * Resolve which user's transactions a request is acting on. Non-admins are
 * always pinned to themselves regardless of any `userId` query param —
 * the param is *only* honoured for admins. This is the single point where
 * cross-tenant access is granted, so it stays small and audited.
 */
const targetUserFor = (actor: Actor, requested?: string): string =>
  actor.role === 'ADMIN' && requested ? requested : actor.id;

/**
 * Cursor pagination: callers send back the last seen `id` and we look up
 * the next page using a (date, id) tuple. Skipping by offset would re-scan
 * earlier rows on every page; this stays O(limit) regardless of position.
 *
 * Admin override: if the actor is ADMIN and `q.userId` is supplied, the
 * list returns that user's transactions. Without the override there was
 * no API surface for an admin to enumerate a specific user's ledger,
 * which made the admin-edit path (already supported on getById/update/
 * softDelete) impossible to actually drive from the frontend. The
 * override closes that asymmetry.
 *
 * `deletedAt: null` is intentionally not added explicitly — the prisma
 * client extension in config/prisma.ts injects it for findMany on
 * Transaction. Keeping the filter implicit here means a future caller
 * who forgets to add it still gets the safe behaviour by default.
 */
export async function list(actor: Actor, q: ListTransactionsQuery) {
  const userId = targetUserFor(actor, q.userId);

  const where: Prisma.TransactionWhereInput = {
    userId,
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

/**
 * Single-row lookup for read/update/delete. The ownership constraint is
 * pushed into the WHERE clause rather than enforced by a post-fetch
 * `tx.userId !== userId` branch (defense in depth — a future change to
 * use findUnique without the post-check would silently leak data via
 * IDOR). Admins are allowed cross-tenant access by skipping the userId
 * predicate.
 *
 * `findFirst` (not `findUnique`) is required so the soft-delete prisma
 * extension fires; it adds `deletedAt: null` only to find{First,Many}/
 * count/aggregate/groupBy, not to the strictly-unique findUnique.
 */
async function findOwnedById(actor: Actor, id: string) {
  const tx = await prisma.transaction.findFirst({
    where: { id, ...(actor.role === 'ADMIN' ? {} : { userId: actor.id }) },
    include: DEFAULT_INCLUDE,
  });
  if (!tx) throw AppError.notFound('Transaction not found');
  return tx;
}

export async function getById(actor: Actor, id: string) {
  return findOwnedById(actor, id);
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

export async function update(actor: Actor, id: string, input: UpdateTransactionInput) {
  const existing = await findOwnedById(actor, id);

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

export async function softDelete(actor: Actor, id: string) {
  const existing = await findOwnedById(actor, id);

  await prisma.transaction.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  await invalidateAnalyticsCache(existing.userId);
}
