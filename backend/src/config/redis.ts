import Redis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

// one client per process; ioredis pools internally. lazyConnect so the
// process can boot even if redis is down (caching falls back to direct DB).
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  // when redis is down, fail commands immediately instead of queueing them.
  // without this, every cached request paid ~12s waiting for the offline
  // queue to drain through retries before falling back to the loader
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  // background connection retry — gentle backoff so a brief flap doesn't
  // hammer the server, capped so reconnect-after-recovery is quick
  retryStrategy: (times) => Math.min(times * 200, 2_000),
});

// log at most once per minute so a downed redis doesn't drown the log
// stream — ioredis emits the same error on every queued command at the
// retry rate, which used to mean tens of thousands of identical lines per
// outage. The `lastLogged` closure throttles to one entry/minute regardless.
let lastRedisErrorLoggedAt = 0;
redis.on('error', (err) => {
  const now = Date.now();
  if (now - lastRedisErrorLoggedAt < 60_000) return;
  lastRedisErrorLoggedAt = now;
  logger.error({ err: err.message }, 'redis error');
});

redis.on('connect', () => logger.info('redis connected'));

// fire-and-forget connect so an unreachable redis at boot doesn't crash
// the api — endpoints just stop hitting cache and fall through to DB
void redis.connect().catch((err) => logger.warn({ err: err.message }, 'redis initial connect failed'));
