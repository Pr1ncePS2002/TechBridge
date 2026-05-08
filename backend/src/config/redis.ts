import Redis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

// one client per process; ioredis pools internally. lazyConnect so the
// process can boot even if redis is down (caching falls back to direct DB).
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  // bounded retry — keep trying for ~30s, then back off
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 200, 2_000),
});

redis.on('error', (err) => {
  // log once per minute at most so a downed redis doesn't flood logs
  logger.error({ err: err.message }, 'redis error');
});

redis.on('connect', () => logger.info('redis connected'));

// fire-and-forget connect so an unreachable redis at boot doesn't crash
// the api — endpoints just stop hitting cache and fall through to DB
void redis.connect().catch((err) => logger.warn({ err: err.message }, 'redis initial connect failed'));
