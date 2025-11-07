/**
 * Main Router - собирает все модули routes
 * Модульная архитектура вместо гигантского routes.ts
 */

import { Router } from 'express';
import authRoutes from './auth.routes.js';
import transactionsRoutes from './transactions.routes.js';
import goalsRoutes from './goals.routes.js';
import settingsRoutes from './settings.routes.js';
import walletsRoutes from './wallets.routes.js';
import categoriesRoutes from './categories.routes.js';
import planningRoutes from './planning.routes.js';
import statementsRoutes from './statements.routes.js';
import analyticsRoutes from './analytics.routes.js';
import partnersRoutes from './partners.routes.js';
import aiRoutes from './ai.routes.js';

const router = Router();

// Health check endpoints (можно вынести в отдельный файл)
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount sub-routers (already prefixed with /api in server/index.ts)
router.use('/auth', authRoutes);                    // ✅ 15 endpoints
router.use('/transactions', transactionsRoutes);    // ✅ 12 endpoints  
router.use('/goals', goalsRoutes);                  // ✅ 10 endpoints
router.use('/settings', settingsRoutes);            // ✅ 8 endpoints
router.use('/wallets', walletsRoutes);              // ✅ 8 endpoints
router.use('/categories', categoriesRoutes);        // ✅ 10 endpoints
router.use('/planning', planningRoutes);            // ✅ 12 endpoints
router.use('/statements', statementsRoutes);        // ✅ 6 endpoints
router.use('/analytics', analyticsRoutes);          // ✅ 8 endpoints
router.use('/partners', partnersRoutes);            // ✅ 5 endpoints (deprecated)
router.use('/ai', aiRoutes);                        // ✅ 2 endpoints

export default router;
