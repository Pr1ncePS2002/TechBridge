import { Router } from 'express';
import { Role } from '@prisma/client';
import * as categoriesController from '../controllers/categories.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';
import { defaultLimiter, transactionsLimiter } from '../middleware/rateLimit.middleware';
import {
  createCategorySchema,
  idParamSchema,
  updateCategorySchema,
} from '../validators/categories.schemas';

const router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: List categories visible to the current user (system + own)
 *     tags: [Categories]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: List of categories }
 */
router.get('/', defaultLimiter, categoriesController.list);

router.post(
  '/',
  transactionsLimiter,
  requireRoles(Role.ADMIN, Role.USER),
  validate(createCategorySchema),
  categoriesController.create,
);

router.patch(
  '/:id',
  transactionsLimiter,
  requireRoles(Role.ADMIN, Role.USER),
  validate(updateCategorySchema),
  categoriesController.update,
);

router.delete(
  '/:id',
  transactionsLimiter,
  requireRoles(Role.ADMIN, Role.USER),
  validate(idParamSchema),
  categoriesController.remove,
);

export default router;
