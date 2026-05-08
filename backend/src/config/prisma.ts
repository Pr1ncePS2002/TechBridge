import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { logger } from './logger';

// single client per process. Prisma already pools connections internally,
// so spinning up a new one per request would just exhaust the pool.
export const prisma = new PrismaClient({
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
  // @ts-expect-error prisma's typed event names are a discriminated union
  prisma.$on('query', (e: { duration: number; query: string }) => {
    if (e.duration > 100) {
      logger.warn({ duration: e.duration, query: e.query }, 'slow query');
    }
  });
}
