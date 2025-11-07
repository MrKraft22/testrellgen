/**
 * Planning Routes
 * Handles: recurring transactions, budget forecasts, savings plans
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { legacyStorage } from '../storage.legacy.js'; // TODO: Migrate forecasts/savings to repositories
import { requireAuth, requireAuthWithPartner } from '../middleware/auth.middleware.js';
import { 
  insertRecurringTransactionSchema,
  updateRecurringTransactionSchema,
  insertBudgetForecastSchema,
  insertSavingsPlanSchema,
  updateSavingsPlanSchema 
} from '@shared/schema';
import { calculateGoalProgress } from '../utils/calculations.js';
import { logger } from '../logger.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

// ============ RECURRING TRANSACTIONS ============

/**
 * GET /api/planning/recurring
 * Get all recurring transactions
 */
router.get('/recurring', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const recurring = await repositories.recurring.findByUser(userId);
  
  res.json(recurring);
}));

/**
 * GET /api/planning/recurring/:id
 * Get single recurring transaction
 */
router.get('/recurring/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  const recurring = await repositories.recurring.findById(id);
  
  if (!recurring) {
    return res.status(404).json({
      error: 'Recurring transaction not found'
    });
  }

  // Security: Check ownership
  if (recurring.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  res.json(recurring);
}));

/**
 * POST /api/planning/recurring
 * Create recurring transaction
 */
router.post('/recurring', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  const couple = (req as any).couple;

  const validated = insertRecurringTransactionSchema.parse(req.body);

  const recurring = await repositories.recurring.create({
    userId,
    partnerId: partner.id,
    coupleId: couple?.id || null,
    ...validated
  } as any);

  logger.info('Recurring transaction created', {
    userId,
    recurringId: recurring.id,
    title: validated.title
  });

  res.status(201).json(recurring);
}));

/**
 * PUT /api/planning/recurring/:id
 * Update recurring transaction
 */
router.put('/recurring/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.recurring.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = updateRecurringTransactionSchema.parse(req.body);
  const updated = await repositories.recurring.update(id, validated as any);

  logger.info('Recurring transaction updated', {
    userId,
    recurringId: id
  });

  res.json(updated);
}));

/**
 * DELETE /api/planning/recurring/:id
 * Delete recurring transaction
 */
router.delete('/recurring/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.recurring.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await repositories.recurring.delete(id);

  logger.info('Recurring transaction deleted', {
    userId,
    recurringId: id
  });

  res.json({
    message: 'Recurring transaction deleted'
  });
}));

// ============ BUDGET FORECASTS ============

/**
 * GET /api/planning/forecasts
 * Get all budget forecasts
 */
router.get('/forecasts', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const forecasts = await legacyStorage.getBudgetForecasts(userId);
  
  res.json(forecasts);
}));

/**
 * GET /api/planning/forecasts/:id
 * Get single budget forecast
 */
router.get('/forecasts/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  const forecast = await legacyStorage.getBudgetForecast(id);
  
  if (!forecast) {
    return res.status(404).json({ error: 'Forecast not found' });
  }

  if (forecast.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  res.json(forecast);
}));

/**
 * POST /api/planning/forecasts
 * Create budget forecast
 */
router.post('/forecasts', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  const couple = (req as any).couple;

  const validated = insertBudgetForecastSchema.parse(req.body);

  const forecast = await legacyStorage.createBudgetForecast({
    userId,
    partnerId: partner.id,
    coupleId: couple?.id || null,
    ...validated
  } as any);

  logger.info('Budget forecast created', {
    userId,
    forecastId: forecast.id
  });

  res.status(201).json(forecast);
}));

/**
 * DELETE /api/planning/forecasts/:id
 * Delete budget forecast
 */
router.delete('/forecasts/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  const existing = await legacyStorage.getBudgetForecast(id);
  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await legacyStorage.deleteBudgetForecast(id);

  res.json({
    message: 'Budget forecast deleted'
  });
}));

// ============ SAVINGS PLANS ============

/**
 * GET /api/planning/savings
 * Get all savings plans
 */
router.get('/savings', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const plans = await legacyStorage.getSavingsPlans(userId);
  
  res.json(plans);
}));

/**
 * GET /api/planning/savings/:id
 * Get single savings plan
 */
router.get('/savings/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  const plan = await legacyStorage.getSavingsPlan(id);
  
  if (!plan) {
    return res.status(404).json({ error: 'Savings plan not found' });
  }

  if (plan.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Calculate progress
  const progress = calculateGoalProgress(
    parseFloat(plan.currentAmount || '0'),
    parseFloat(plan.targetAmount)
  );

  res.json({
    ...plan,
    progress
  });
}));

/**
 * POST /api/planning/savings
 * Create savings plan
 */
router.post('/savings', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  const couple = (req as any).couple;

  const validated = insertSavingsPlanSchema.parse(req.body);

  const plan = await legacyStorage.createSavingsPlan({
    userId,
    partnerId: partner.id,
    coupleId: couple?.id || null,
    ...validated
  } as any);

  logger.info('Savings plan created', {
    userId,
    planId: plan.id,
    title: validated.title
  });

  res.status(201).json(plan);
}));

/**
 * PUT /api/planning/savings/:id
 * Update savings plan
 */
router.put('/savings/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  const existing = await legacyStorage.getSavingsPlan(id);
  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = updateSavingsPlanSchema.parse(req.body);
  const updated = await legacyStorage.updateSavingsPlan(id, validated);

  logger.info('Savings plan updated', {
    userId,
    planId: id
  });

  res.json(updated);
}));

/**
 * DELETE /api/planning/savings/:id
 * Delete savings plan
 */
router.delete('/savings/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  const existing = await legacyStorage.getSavingsPlan(id);
  if (!existing) {
    return res.status(404).json({ error: 'Not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await legacyStorage.deleteSavingsPlan(id);

  res.json({
    message: 'Savings plan deleted'
  });
}));

export default router;
