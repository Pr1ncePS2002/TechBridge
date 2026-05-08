import { Router } from 'express';
import { Role } from '@prisma/client';
import * as txController from '../controllers/transactions.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';
import { transactionsLimiter } from '../middleware/rateLimit.middleware';
import {
  createTransactionSchema,
  idParamSchema,
  listTransactionsSchema,
  updateTransactionSchema,
} from '../validators/transactions.schemas';

const router = Router();

router.use(requireAuth);
router.use(transactionsLimiter);

/**
 * @swagger
 * /transactions:
 *   get:
 *     summary: List the current user's transactions (cursor-paginated)
 *     tags: [Transactions]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: cursor,     schema: { type: string } }
 *       - { in: query, name: limit,      schema: { type: integer, minimum: 1, maximum: 100, default: 50 } }
 *       - { in: query, name: type,       schema: { type: string, enum: [INCOME, EXPENSE] } }
 *       - { in: query, name: categoryId, schema: { type: string } }
 *       - { in: query, name: search,     schema: { type: string } }
 *       - { in: query, name: from,       schema: { type: string, format: date } }
 *       - { in: query, name: to,         schema: { type: string, format: date } }
 *     responses:
 *       200: { description: Paginated list }
 */
router.get('/', validate(listTransactionsSchema), txController.list);

/**
 * @swagger
 * /transactions/{id}:
 *   get:
 *     summary: Fetch a single transaction
 *     tags: [Transactions]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200: { description: Transaction }
 *       404: { description: Not found }
 */
router.get('/:id', validate(idParamSchema), txController.getById);

router.post(
  '/',
  requireRoles(Role.ADMIN, Role.USER),
  validate(createTransactionSchema),
  txController.create,
);

router.patch(
  '/:id',
  requireRoles(Role.ADMIN, Role.USER),
  validate(updateTransactionSchema),
  txController.update,
);

router.delete(
  '/:id',
  requireRoles(Role.ADMIN, Role.USER),
  validate(idParamSchema),
  txController.remove,
);

export default router;
