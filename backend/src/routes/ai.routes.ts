import { Router } from 'express';
import * as aiController from '../controllers/ai.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireSameOrigin } from '../middleware/origin.middleware';
import { validate } from '../middleware/validate.middleware';
import { aiLimiter, defaultLimiter } from '../middleware/rateLimit.middleware';
import { chatSchema } from '../validators/ai.schemas';

const router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /ai/status:
 *   get:
 *     summary: Whether AI features are enabled on this deployment
 *     description: >
 *       Returns `{ enabled: false }` when GEMINI_API_KEY is unset, so the UI
 *       can hide chat instead of surfacing a 501.
 *     tags: [AI]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: AI configuration flag
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 enabled: { type: boolean }
 */
router.get('/status', defaultLimiter, aiController.status);

/**
 * @swagger
 * /ai/chat:
 *   post:
 *     summary: Ask the AI assistant a question about your finances
 *     tags: [AI]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [message]
 *             properties:
 *               message: { type: string, minLength: 1, maxLength: 500 }
 *     responses:
 *       200: { description: Answer text plus cached flag }
 *       501: { description: AI features are not configured (no API key) }
 *       503: { description: AI provider unavailable }
 */
router.post('/chat', aiLimiter, validate(chatSchema), aiController.chat);

/**
 * @swagger
 * /ai/history:
 *   get:
 *     summary: Retrieve the current conversation history for the authenticated user
 *     tags: [AI]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Array of conversation messages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 messages:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       role: { type: string, enum: [user, assistant] }
 *                       text: { type: string }
 *   delete:
 *     summary: Clear the conversation history for the authenticated user
 *     tags: [AI]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: History cleared }
 */
router.get('/history', defaultLimiter, aiController.getHistory);
// DELETE is state-changing on a cookie-bearing session — same CSRF posture
// as /auth/logout, so requireSameOrigin gates it.
router.delete('/history', defaultLimiter, requireSameOrigin, aiController.deleteHistory);

export default router;
