import { Router } from 'express';
import { Role } from '@prisma/client';
import * as usersController from '../controllers/users.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';
import { defaultLimiter, transactionsLimiter } from '../middleware/rateLimit.middleware';
import { listUsersSchema, updateUserSchema } from '../validators/users.schemas';

const router = Router();

router.use(requireAuth);
router.use(requireRoles(Role.ADMIN));

/**
 * @swagger
 * /users:
 *   get:
 *     summary: List users (admin only)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: limit,  schema: { type: integer, minimum: 1, maximum: 200 } }
 *     responses:
 *       200: { description: User list }
 */
router.get('/', defaultLimiter, validate(listUsersSchema), usersController.list);

/**
 * @swagger
 * /users/{id}:
 *   patch:
 *     summary: Change a user's role or active flag (admin only)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: Updated user }
 *       409: { description: Refuses if it would leave zero active admins }
 */
router.patch('/:id', transactionsLimiter, validate(updateUserSchema), usersController.update);

export default router;
