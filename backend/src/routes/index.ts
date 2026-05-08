import { Router } from 'express';
import analyticsRoutes from './analytics.routes';
import authRoutes from './auth.routes';
import categoriesRoutes from './categories.routes';
import healthRoutes from './health.routes';
import transactionsRoutes from './transactions.routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/categories', categoriesRoutes);
router.use('/transactions', transactionsRoutes);
router.use('/analytics', analyticsRoutes);

// ai and users mount in Phase 9
export default router;
