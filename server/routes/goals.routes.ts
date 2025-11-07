/**
 * Goals Routes  
 * Handles: financial goals, goal items, contributions
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { requireAuth, requireAuthWithCouple } from '../middleware/auth.middleware.js';
import { 
  insertGoalSchema, 
  updateGoalSchema,
  insertGoalItemSchema,
  updateGoalItemSchema 
} from '@shared/schema';
import { calculateGoalProgress } from '../utils/calculations.js';
import { logger } from '../logger.js';

const router = Router();

// Async handler
function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/goals
 * Get all goals for current user's couple
 */
router.get('/', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const { coupleId } = req as any;
  
  // Repository loads goals WITH items in ONE query (NO N+1!)
  const goals = await repositories.goals.findByCouple(coupleId);
  
  res.json(goals);
}));

/**
 * GET /api/goals/:id
 * Get single goal with items
 */
router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  
  // Repository loads goal WITH items in ONE query (NO N+1!)
  const goal = await repositories.goals.findById(id);
  if (!goal) {
    return res.status(404).json({
      error: 'Goal not found',
      message: 'Цель не найдена'
    });
  }

  // Security: Check access
  const couple = await repositories.couples.findByUser(req.session.userId!);
  if (!couple || goal.coupleId !== couple.id) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'У вас нет доступа к этой цели'
    });
  }

  res.json(goal);
}));

/**
 * POST /api/goals
 * Create new goal
 */
router.post('/', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { coupleId } = req as any;

  const validated = insertGoalSchema.parse(req.body);

  const goal = await repositories.goals.create({
    ...validated,
    coupleId,
  } as any);

  logger.info('Goal created', {
    userId,
    goalId: goal.id,
    name: validated.name
  });

  res.status(201).json(goal);
}));

/**
 * PUT /api/goals/:id
 * Update goal
 */
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check access
  const existing = await repositories.goals.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  const couple = await repositories.couples.findByUser(userId);
  if (!couple || existing.coupleId !== couple.id) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'У вас нет прав на изменение этой цели'
    });
  }

  const validated = updateGoalSchema.parse(req.body);
  const updated = await repositories.goals.update(id, validated as any);

  logger.info('Goal updated', {
    userId,
    goalId: id
  });

  res.json(updated);
}));

/**
 * DELETE /api/goals/:id
 * Delete goal
 */
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check access
  const existing = await repositories.goals.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  const couple = await repositories.couples.findByUser(userId);
  if (!couple || existing.coupleId !== couple.id) {
    return res.status(403).json({
      error: 'Forbidden'
    });
  }

  await repositories.goals.delete(id);

  logger.info('Goal deleted', {
    userId,
    goalId: id
  });

  res.json({
    message: 'Цель удалена'
  });
}));

/**
 * GET /api/goals/:goalId/items
 * Get goal items
 */
router.get('/:goalId/items', requireAuth, asyncHandler(async (req, res) => {
  const goalId = parseInt(req.params.goalId);
  
  // Get goal with items - repository loads both in one query
  const goal: any = await repositories.goals.findById(goalId);
  const items = goal?.items || [];
  
  res.json(items);
}));

/**
 * POST /api/goals/:goalId/items
 * Add item to goal
 */
router.post('/:goalId/items', requireAuth, asyncHandler(async (req, res) => {
  const goalId = parseInt(req.params.goalId);
  const userId = req.session.userId!;

  // Check goal access
  const goal = await repositories.goals.findById(goalId);
  if (!goal) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  const couple = await repositories.couples.findByUser(userId);
  if (!couple || goal.coupleId !== couple.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = insertGoalItemSchema.parse({
    ...req.body,
    goalId
  });

  const item = await repositories.goals.createItem(validated as any);

  logger.info('Goal item created', {
    userId,
    goalId,
    itemId: item.id
  });

  res.status(201).json(item);
}));

/**
 * PUT /api/goals/items/:id
 * Update goal item
 */
router.put('/items/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check access via getItemById method
  const existing = await repositories.goals.getItemById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Goal item not found' });
  }

  const goal = await repositories.goals.findById(existing.goalId);
  if (!goal) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  const couple = await repositories.couples.findByUser(userId);
  if (!couple || goal.coupleId !== couple.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = updateGoalItemSchema.parse(req.body);
  const updated = await repositories.goals.updateItem(id, validated as any);

  res.json(updated);
}));

/**
 * DELETE /api/goals/items/:id
 * Delete goal item
 */
router.delete('/items/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check access
  const existing = await repositories.goals.getItemById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Goal item not found' });
  }

  const goal = await repositories.goals.findById(existing.goalId);
  if (!goal) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  const couple = await repositories.couples.findByUser(userId);
  if (!couple || goal.coupleId !== couple.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await repositories.goals.deleteItem(id);

  res.json({
    message: 'Элемент цели удалён'
  });
}));

/**
 * GET /api/goals/:goalId/progress
 * Get goal progress statistics
 */
router.get('/:goalId/progress', requireAuth, asyncHandler(async (req, res) => {
  const goalId = parseInt(req.params.goalId);
  
  // Repository loads goal WITH items in one query
  const goal: any = await repositories.goals.findById(goalId);
  if (!goal) {
    return res.status(404).json({ error: 'Goal not found' });
  }

  const items = goal.items || [];
  
  const totalTarget = items.reduce((sum: number, item: any) => 
    sum + parseFloat(item.targetAmount?.toString() || '0'), 0);
  
  const totalCurrent = items.reduce((sum: number, item: any) => 
    sum + parseFloat(item.currentAmount?.toString() || '0'), 0);
  
  const progress = calculateGoalProgress(totalCurrent, totalTarget);

  res.json({
    goalId,
    totalTarget,
    totalCurrent,
    remaining: totalTarget - totalCurrent,
    progress,
    itemsCount: items.length,
    completedItems: items.filter((item: any) => item.isCompleted).length
  });
}));

export default router;
