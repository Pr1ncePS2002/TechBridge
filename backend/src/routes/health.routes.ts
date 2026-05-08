import { Router } from 'express';
import { prisma } from '../config/prisma';
import { redis } from '../config/redis';

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Liveness probe (always 200 if the process is up)
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is up
 */
// dependency-free liveness — Railway's healthcheck doesn't care about
// downstream state, only that the process responds. /health/ready below
// reports DB/Redis status for dashboards.
router.get('/', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

/**
 * @swagger
 * /health/ready:
 *   get:
 *     summary: Readiness probe (checks DB and Redis)
 *     tags: [Health]
 *     responses:
 *       200: { description: All dependencies healthy }
 *       503: { description: At least one dependency is failing }
 */
router.get('/ready', async (_req, res) => {
  const checks = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    redis.ping(),
  ]);

  const result = {
    db: checks[0].status === 'fulfilled' ? 'ok' : 'down',
    redis: checks[1].status === 'fulfilled' ? 'ok' : 'down',
  };
  const allOk = result.db === 'ok' && result.redis === 'ok';
  res.status(allOk ? 200 : 503).json({ status: allOk ? 'ok' : 'degraded', ...result });
});

export default router;
