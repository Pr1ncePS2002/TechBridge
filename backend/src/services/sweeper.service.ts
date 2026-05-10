import { prisma } from '../config/prisma';
import { logger } from '../config/logger';

/**
 * Refresh-token sweeper.
 *
 * The schema has an index on `expiresAt` precisely so a periodic janitor
 * can prune dead rows in O(log n). Without the sweeper, the table grows
 * linearly with traffic forever — every access-token expiry round-trips
 * through /auth/refresh and creates a new RefreshToken row. At 100K
 * users * one access expiry every 15 min, that's ~9.6M rows/day with
 * the bulk of them already revoked or expired.
 *
 * Two prune predicates:
 *   1. `expiresAt < now`            — the token can never authenticate again
 *   2. `revokedAt < now - 24h`      — keep recently-revoked rows for the
 *                                     replay-detection window, then drop
 *
 * Runs as a Node setInterval (single-process, in-band). For multi-replica
 * deployments swap this for pg_cron or a leader-elected job — the work is
 * idempotent and small enough that a brief overlap between replicas is
 * harmless.
 */

const ONE_HOUR_MS = 60 * 60 * 1_000;
const REPLAY_GRACE_MS = 24 * ONE_HOUR_MS;

export async function sweepRefreshTokens(): Promise<number> {
  const now = new Date();
  const replayCutoff = new Date(now.getTime() - REPLAY_GRACE_MS);

  try {
    const { count } = await prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { not: null, lt: replayCutoff } },
        ],
      },
    });
    if (count > 0) logger.info({ count }, 'refresh-token sweep complete');
    return count;
  } catch (err) {
    // sweeper failures must never crash the process
    logger.warn({ err: (err as Error).message }, 'refresh-token sweep failed');
    return 0;
  }
}

let timer: NodeJS.Timeout | null = null;

/**
 * Starts the sweeper on a 1h interval, with an immediate first run so a
 * fresh replica catches the backlog from before it booted.
 *
 * Returns a stopper for tests / graceful shutdown. Calling start twice is
 * a no-op (the timer reference is already alive).
 */
export function startRefreshTokenSweeper(): () => void {
  if (timer) return stopRefreshTokenSweeper;
  void sweepRefreshTokens();
  timer = setInterval(() => void sweepRefreshTokens(), ONE_HOUR_MS);
  // unref so the sweeper doesn't keep an idle process alive on its own
  timer.unref();
  return stopRefreshTokenSweeper;
}

export function stopRefreshTokenSweeper(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
