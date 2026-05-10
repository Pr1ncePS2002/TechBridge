import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { logger } from './logger';

// single client per process. Prisma already pools connections internally,
// so spinning up a new one per request would just exhaust the pool.
const basePrisma = new PrismaClient({
  log:
    env.NODE_ENV === 'development'
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ]
      : [{ emit: 'event', level: 'warn' }, { emit: 'event', level: 'error' }],
});

// dev-only — surface slow queries in the same log stream as everything else
if (env.NODE_ENV === 'development') {
  basePrisma.$on('query', (e) => {
    if (e.duration > 100) {
      logger.warn({ duration: e.duration, query: e.query }, 'slow query');
    }
  });
}

// Soft-delete enforcement extension.
//
// All transaction reads must filter `deletedAt: null` or analytics quietly
// drift. Each callsite already does this explicitly today, but a single
// forgotten WHERE in a future endpoint would silently pollute totals. This
// extension is defense-in-depth: it injects `deletedAt: null` into Transaction
// reads when the caller hasn't expressed an opinion. Callers that *want* to
// see deleted rows (e.g. a future trash bin) can pass `deletedAt: { not: null }`
// or `deletedAt: undefined` explicitly — the extension only fills in the
// default when `deletedAt` is missing.
//
// Caveats:
//  - findUnique/findUniqueOrThrow are skipped on purpose: their `where` must
//    stay strictly unique, and the existing services already null-check
//    `tx.deletedAt` after lookup.
//  - Writes (create/update/delete/upsert/*Many) are not touched — soft delete
//    is a write operation, and we don't want to clobber the path that sets
//    `deletedAt` in the first place.
//  - $queryRaw bypasses the extension; analytics' raw monthly-trend SQL keeps
//    its explicit `AND "deletedAt" IS NULL` filter and must continue to.
const READ_OPS_TO_PATCH = new Set([
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

export const prisma = basePrisma.$extends({
  name: 'soft-delete-transaction',
  query: {
    transaction: {
      async $allOperations({ operation, args, query }) {
        if (READ_OPS_TO_PATCH.has(operation)) {
          // `args` is typed as a union across operations; the WHERE shape is
          // common to every op in the set, so the cast is safe and local.
          const a = args as { where?: Record<string, unknown> };
          const where = a.where ?? {};
          if (!('deletedAt' in where)) {
            a.where = { ...where, deletedAt: null };
          }
        }
        return query(args);
      },
    },
  },
});
