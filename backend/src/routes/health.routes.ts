import { Router } from 'express';

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Liveness probe
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is up
 */
// kept dependency-free so it answers even if Postgres/Redis are flapping —
// Railway's health check doesn't care about downstream state, just that the
// process responds. richer health (db/redis pings) lives in /health/ready.
router.get('/', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

export default router;
