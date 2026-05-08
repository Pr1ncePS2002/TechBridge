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

export default router;
