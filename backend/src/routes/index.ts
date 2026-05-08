import { Router } from 'express';
import aiRoutes from './ai.routes';
import analyticsRoutes from './analytics.routes';
import authRoutes from './auth.routes';
import categoriesRoutes from './categories.routes';
import healthRoutes from './health.routes';
import transactionsRoutes from './transactions.routes';
import usersRoutes from './users.routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/categories', categoriesRoutes);
router.use('/transactions', transactionsRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/ai', aiRoutes);
router.use('/users', usersRoutes);

export default router;
