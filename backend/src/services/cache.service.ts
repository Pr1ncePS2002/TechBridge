import { redis } from '../config/redis';
import { logger } from '../config/logger';

const CACHE_PREFIX = 'tb:';

const k = (key: string) => `${CACHE_PREFIX}${key}`;

// Per-key in-process singleflight map. When a cached key expires or is
// invalidated and N requests miss simultaneously, the loader used to fan
// out N times — every concurrent dashboard mount fired four parallel
// analytics queries, so 50 concurrent sessions briefly hammered Postgres
// with 200 jobs. Sharing the in-flight Promise collapses that to one
// loader per key per process. Multi-replica deployments still see one
// loader per replica (acceptable; for stricter single-flight, add a
// `SET … NX EX 5` mutex in Redis).
const inflight = new Map<string, Promise<unknown>>();

/**
 * Cache-aside helper. Returns cached JSON if present, otherwise runs the
 * loader, stores the result with the given TTL, and returns it.
 *
 * Redis errors never propagate to callers — a flapping cache should
 * degrade to direct DB reads, not 500 the user. Misses are logged at debug.
 */
export async function withCachedJson<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const hit = await redis.get(k(key));
    if (hit) return JSON.parse(hit) as T;
  } catch (err) {
    logger.warn({ err: (err as Error).message, key }, 'cache get failed');
  }

  // Singleflight: if another request is already loading this key, wait on
  // its result instead of starting a parallel job. The map is cleared in
  // the finally block so a failed load doesn't poison subsequent calls.
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = (async () => {
    try {
      const fresh = await loader();
      try {
        await redis.set(k(key), JSON.stringify(fresh), 'EX', ttlSeconds);
      } catch (err) {
        logger.warn({ err: (err as Error).message, key }, 'cache set failed');
      }
      return fresh;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, promise);
  return promise;
}

/**
 * Delete every key matching a glob. Uses SCAN, never KEYS — KEYS blocks the
 * single redis thread and a few thousand keys is enough to feel it.
 */
export async function invalidatePattern(pattern: string): Promise<number> {
  const fullPattern = k(pattern);
  let deleted = 0;
  try {
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', fullPattern, 'COUNT', 200);
      cursor = next;
      if (keys.length > 0) {
        deleted += await redis.del(...keys);
      }
    } while (cursor !== '0');
  } catch (err) {
    logger.warn({ err: (err as Error).message, pattern }, 'cache invalidate failed');
  }
  return deleted;
}

export async function del(key: string): Promise<void> {
  try {
    await redis.del(k(key));
  } catch (err) {
    logger.warn({ err: (err as Error).message, key }, 'cache del failed');
  }
}

// Domain-specific helpers. Keeping invalidation logic centralised here means
// services don't have to know about cache key shapes.

export const invalidateAnalyticsCache = (userId: string) =>
  invalidatePattern(`analytics:*:${userId}:*`);

export const invalidateCategoriesCache = (userId: string) =>
  del(`categories:user:${userId}`);
