import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { sanitizeText } from '../utils/sanitize';
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../validators/categories.schemas';
import { invalidateCategoriesCache } from './cache.service';

/**
 * Categories visible to a user are: every system category, plus their own.
 * The dashboard merges them, so the API does the merge once instead of
 * making the FE union two lists.
 */
export async function listForUser(userId: string) {
  return prisma.category.findMany({
    where: { OR: [{ isSystem: true }, { userId }] },
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
  });
}

export async function create(userId: string, input: CreateCategoryInput) {
  const name = sanitizeText(input.name, 80);
  if (!name) throw AppError.badRequest('name cannot be empty');

  try {
    const created = await prisma.category.create({
      data: {
        userId,
        name,
        icon: input.icon ?? null,
        color: input.color ?? null,
        isSystem: false,
      },
    });
    await invalidateCategoriesCache(userId);
    return created;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw AppError.conflict('You already have a category with that name');
    }
    throw err;
  }
}

export async function update(userId: string, id: string, input: UpdateCategoryInput) {
  // ownership check up front — system categories aren't editable, and
  // a user can't touch another user's category
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound('Category not found');
  if (existing.isSystem) throw AppError.forbidden('System categories are read-only');
  if (existing.userId !== userId) throw AppError.forbidden();

  const data: Prisma.CategoryUpdateInput = {};
  if (input.name !== undefined) data.name = sanitizeText(input.name, 80);
  if (input.icon !== undefined) data.icon = input.icon;
  if (input.color !== undefined) data.color = input.color;

  const updated = await prisma.category.update({ where: { id }, data });
  await invalidateCategoriesCache(userId);
  return updated;
}

export async function remove(userId: string, id: string) {
  const existing = await prisma.category.findUnique({
    where: { id },
    // Count only *live* transactions. Without the deletedAt filter, a
    // category whose only references are soft-deleted rows is permanently
    // un-deletable from the user's perspective ("I cleared everything,
    // why can't I remove it?"). The soft-delete extension on the prisma
    // client doesn't reach nested _count relations, so we filter inline.
    include: { _count: { select: { transactions: { where: { deletedAt: null } } } } },
  });
  if (!existing) throw AppError.notFound('Category not found');
  if (existing.isSystem) throw AppError.forbidden('System categories are read-only');
  if (existing.userId !== userId) throw AppError.forbidden();

  // refuse to orphan transactions; the FE should prompt to reassign first
  if (existing._count.transactions > 0) {
    throw AppError.conflict('Reassign the transactions in this category first');
  }

  await prisma.category.delete({ where: { id } });
  await invalidateCategoriesCache(userId);
}
