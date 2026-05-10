import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { validate } from '../middleware/validate.middleware';
import { authLimiter, defaultLimiter } from '../middleware/rateLimit.middleware';
import { requireAuth } from '../middleware/auth.middleware';
import { requireSameOrigin } from '../middleware/origin.middleware';
import { loginSchema, registerSchema } from '../validators/auth.schemas';

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Auth
 *     description: Registration, login, refresh, logout
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Create a new account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, name]
 *             properties:
 *               email:    { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               name:     { type: string }
 *     responses:
 *       201: { description: Created — returns access token + sets refresh cookie }
 *       409: { description: Email already registered }
 */
router.post('/register', authLimiter, validate(registerSchema), authController.register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Exchange credentials for tokens
 *     tags: [Auth]
 *     responses:
 *       200: { description: OK — returns access token + sets refresh cookie }
 *       401: { description: Invalid credentials }
 */
router.post('/login', authLimiter, validate(loginSchema), authController.login);

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Rotate the refresh cookie and issue a new access token
 *     tags: [Auth]
 *     responses:
 *       200: { description: New access token }
 *       401: { description: Missing/invalid/expired refresh token }
 */
// requireSameOrigin protects the SameSite=None refresh cookie from CSRF;
// CORS only stops the attacker reading the response, not from causing the
// rotation. Same logic for /logout below.
router.post('/refresh', authLimiter, requireSameOrigin, authController.refresh);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Revoke the current refresh token
 *     tags: [Auth]
 *     responses:
 *       204: { description: Logged out }
 */
router.post('/logout', defaultLimiter, requireSameOrigin, authController.logout);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Current user
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Current user payload }
 *       401: { description: Not authenticated }
 */
router.get('/me', defaultLimiter, requireAuth, authController.me);

export default router;
