import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { analyticsLimiter } from '../middleware/rateLimit.middleware';

const router = Router();

router.use(requireAuth);
router.use(analyticsLimiter);

/**
 * @swagger
 * /analytics/summary:
 *   get:
 *     summary: Income/expense/net for the given month (defaults to current)
 *     tags: [Analytics]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: year,  schema: { type: integer } }
 *       - { in: query, name: month, schema: { type: integer, minimum: 1, maximum: 12 } }
 *     responses:
 *       200: { description: Summary stats }
 */
router.get('/summary', analyticsController.summary);

/**
 * @swagger
 * /analytics/by-category:
 *   get:
 *     summary: Spend per category for the given month (pie chart data)
 *     tags: [Analytics]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Category breakdown }
 */
router.get('/by-category', analyticsController.byCategory);

/**
 * @swagger
 * /analytics/monthly-trend:
 *   get:
 *     summary: 12 months of income vs expense (line chart data)
 *     tags: [Analytics]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: query, name: year, schema: { type: integer } }]
 *     responses:
 *       200: { description: Monthly trend }
 */
router.get('/monthly-trend', analyticsController.monthlyTrend);

/**
 * @swagger
 * /analytics/income-vs-expense:
 *   get:
 *     summary: Same data as monthly-trend with net per month (bar chart)
 *     tags: [Analytics]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Bar chart data }
 */
router.get('/income-vs-expense', analyticsController.incomeVsExpense);

export default router;
