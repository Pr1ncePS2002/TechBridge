import { Router } from 'express';
import * as aiController from '../controllers/ai.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { aiLimiter } from '../middleware/rateLimit.middleware';
import { chatSchema } from '../validators/ai.schemas';

const router = Router();

router.use(requireAuth);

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
router.get('/history', aiController.getHistory);
router.delete('/history', aiController.deleteHistory);

export default router;
