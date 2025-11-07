/**
 * Wallets Routes
 * Handles: wallet management, capital calibration
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { requireAuth, requireAuthWithPartner } from '../middleware/auth.middleware.js';
import { insertWalletSchema, updateWalletSchema, insertCalibrationSchema } from '@shared/schema';
import { toUSD, calculateCapital } from '../utils/calculations.js';
import { logger } from '../logger.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/wallets
 * Get all wallets for current user
 */
router.get('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  
  const wallets = await repositories.wallets.findByUser(userId);
  
  res.json(wallets);
}));

/**
 * GET /api/wallets/:id
 * Get single wallet
 */
router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  const wallet = await repositories.wallets.findById(id);
  
  if (!wallet) {
    return res.status(404).json({
      error: 'Wallet not found',
      message: 'Кошелёк не найден'
    });
  }

  // Security: Check ownership
  if (wallet.userId !== userId) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'У вас нет доступа к этому кошельку'
    });
  }

  res.json(wallet);
}));

/**
 * POST /api/wallets
 * Create new wallet
 */
router.post('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  const couple = (req as any).couple;

  const validated = insertWalletSchema.parse(req.body);

  // Convert balance to USD
  const balanceUSD = toUSD(
    parseFloat(validated.balance),
    validated.currency
  );

  const wallet = await repositories.wallets.create({
    userId,
    partnerId: partner.id,
    coupleId: couple?.id || null,
    name: validated.name,
    type: validated.type,
    currency: validated.currency,
    balance: validated.balance,
    balanceUsd: balanceUSD.toString(),
    isActive: validated.isActive ?? true
  } as any);

  logger.info('Wallet created', {
    userId,
    walletId: wallet.id,
    name: validated.name
  });

  res.status(201).json(wallet);
}));

/**
 * PUT /api/wallets/:id
 * Update wallet
 */
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.wallets.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Wallet not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = updateWalletSchema.parse(req.body);

  // Recalculate USD if balance or currency changed
  let updateData: any = validated;
  if (validated.balance || validated.currency) {
    const currency = validated.currency || existing.currency;
    const balance = validated.balance || existing.balance;
    const balanceUSD = toUSD(parseFloat(balance), currency);
    updateData.balanceUsd = balanceUSD.toString();
  }

  const updated = await repositories.wallets.update(id, updateData);

  logger.info('Wallet updated', {
    userId,
    walletId: id
  });

  res.json(updated);
}));

/**
 * DELETE /api/wallets/:id
 * Delete wallet
 */
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.wallets.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Wallet not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await repositories.wallets.delete(id);

  logger.info('Wallet deleted', {
    userId,
    walletId: id
  });

  res.json({
    message: 'Кошелёк удалён'
  });
}));

/**
 * POST /api/wallets/:id/calibrate
 * Calibrate wallet balance
 */
router.post('/:id/calibrate', requireAuth, asyncHandler(async (req, res) => {
  const walletId = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const wallet = await repositories.wallets.findById(walletId);
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet not found' });
  }

  if (wallet.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = insertCalibrationSchema.parse(req.body);

  // Calculate difference
  const actualBalance = parseFloat(validated.actualBalance);
  const expectedBalance = parseFloat(validated.expectedBalance);
  const difference = actualBalance - expectedBalance;

  // Create calibration
  const calibration = await repositories.wallets.createCalibration({
    userId,
    partnerId: wallet.partnerId,
    walletId,
    date: validated.date,
    actualBalance: validated.actualBalance,
    expectedBalance: validated.expectedBalance,
    difference: difference.toFixed(2),
    currency: validated.currency,
    notes: validated.notes
  } as any);

  // Update wallet balance
  await repositories.wallets.updateBalance(
    walletId,
    validated.actualBalance,
    toUSD(actualBalance, validated.currency).toString()
  );

  logger.info('Wallet calibrated', {
    userId,
    walletId,
    difference
  });

  res.status(201).json({
    calibration,
    message: 'Калибровка выполнена',
    difference
  });
}));

/**
 * GET /api/wallets/:id/history
 * Get calibration history
 */
router.get('/:id/history', requireAuth, asyncHandler(async (req, res) => {
  const walletId = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const wallet = await repositories.wallets.findById(walletId);
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet not found' });
  }

  if (wallet.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Get calibrations for this wallet
  const walletCalibrations = await repositories.wallets.findCalibrationsByWallet(walletId);

  res.json(walletCalibrations);
}));

/**
 * GET /api/wallets/total-capital
 * Get total capital across all wallets
 */
router.get('/total-capital', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  // Use repository method to get summary (optimized)
  const summary = await repositories.wallets.getSummary(userId);

  res.json(summary);
}));

export default router;
