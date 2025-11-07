/**
 * Partners Routes (DEPRECATED)
 * Handles: legacy partner management
 * NOTE: This is deprecated functionality, kept for backwards compatibility
 * New code should use couple-based architecture instead
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { storage } from '../storage.js'; // ⚠️ DEPRECATED partners - uses old storage.ts
import { requireAuth } from '../middleware/auth.middleware.js';
import { updatePartnerSchema } from '@shared/schema';
import { calculateCapital } from '../utils/calculations.js';
import { logger } from '../logger.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/partners
 * Get current user's partner
 * @deprecated Use couple-based endpoints instead
 */
router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  // DEPRECATED: Use couples API
  const couple = await repositories.couples.findByUser(userId);
  const partner = couple ? { ...couple, userId } : null;
  
  if (!partner) {
    return res.status(404).json({
      error: 'Partner not found',
      message: 'Партнёр не найден. Используйте couple-based API.'
    });
  }

  res.json(partner);
}));

/**
 * GET /api/partners/:id
 * Get specific partner
 * @deprecated Use couple-based endpoints instead
 */
router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  // DEPRECATED: Partners table doesn't exist - use couples
  const partner = await storage.getPartner(id);
  
  if (!partner) {
    return res.status(404).json({ error: 'Partner not found' });
  }

  // Security: Check ownership
  if (partner.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  res.json(partner);
}));

/**
 * PUT /api/partners/:id
 * Update partner
 * @deprecated Use couple-based endpoints instead
 */
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await storage.getPartner(id);
  if (!existing) {
    return res.status(404).json({ error: 'Partner not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = updatePartnerSchema.parse(req.body);
  // DEPRECATED: Keep on storage for now
  const updated = await storage.updatePartner(id, validated);

  logger.info('Partner updated (deprecated)', {
    userId,
    partnerId: id
  });

  res.json(updated);
}));

/**
 * GET /api/partners/:partnerId/statistics
 * Get partner statistics
 * @deprecated Use /api/analytics instead
 */
router.get('/:partnerId/statistics', requireAuth, asyncHandler(async (req, res) => {
  const partnerId = parseInt(req.params.partnerId);
  const userId = req.session.userId!;
  const { period = 'month' } = req.query;

  // Check ownership
  const partner = await storage.getPartner(partnerId);
  if (!partner) {
    return res.status(404).json({ error: 'Partner not found' });
  }

  if (partner.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Calculate capital (deprecated API)
  const partnerAny: any = partner;
  const capital = calculateCapital({
    activeIncome: partnerAny.activeIncome || '0',
    passiveIncome: partnerAny.passiveIncome || '0',
    investmentReturns: partnerAny.investmentReturns || '0',
    basicExpenses: partnerAny.basicExpenses || '0',
    personalExpenses: partnerAny.personalExpenses || '0',
    investments: partnerAny.investments || '0'
  });

  res.json({
    partnerId,
    period,
    capital,
    currency: partnerAny.currency || 'USD',
    note: 'This endpoint is deprecated. Use /api/analytics instead.'
  });
}));

/**
 * GET /api/partners/:partnerId/initial-capital
 * Get initial capital
 * @deprecated Use /api/wallets/total-capital instead
 */
router.get('/:partnerId/initial-capital', requireAuth, asyncHandler(async (req, res) => {
  const partnerId = parseInt(req.params.partnerId);
  const userId = req.session.userId!;

  // Check ownership
  const partner = await storage.getPartner(partnerId);
  if (!partner) {
    return res.status(404).json({ error: 'Partner not found' });
  }

  if (partner.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Get wallets total using repository
  const summary = await repositories.wallets.getSummary(userId);
  const totalCapital = summary.totalCapitalUsd;

  res.json({
    partnerId,
    initialCapital: totalCapital,
    currency: 'USD',
    note: 'This endpoint is deprecated. Use /api/wallets/total-capital instead.'
  });
}));

export default router;
