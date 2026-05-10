import { buildApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { redis } from './config/redis';
import { startRefreshTokenSweeper, stopRefreshTokenSweeper } from './services/sweeper.service';

const app = buildApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'api listening');
});

// Background janitor for the RefreshToken table — prevents unbounded
// growth from every access-token rotation cycle.
startRefreshTokenSweeper();

// Graceful shutdown — Fly sends SIGINT/SIGTERM during Machine replacement.
// Closing the HTTP server stops accepting new connections; we then drain
// outstanding work, stop the sweeper interval, and disconnect Prisma /
// Redis cleanly so we don't leak server-side TCP connections or lose
// the last batch of buffered logs.
let shuttingDown = false;
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');

  stopRefreshTokenSweeper();

  server.close(async (err) => {
    try {
      // disconnect after .close() resolves so in-flight requests can
      // still hit the DB / cache while they wind down
      await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
    } catch (disconnectErr) {
      logger.warn({ err: disconnectErr }, 'error disconnecting clients');
    }
    if (err) {
      logger.error({ err }, 'error during shutdown');
      process.exit(1);
    }
    process.exit(0);
  });

  // failsafe — don't hang forever on slow connections
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
