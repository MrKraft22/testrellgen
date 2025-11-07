/**
 * Categories Routes
 * Handles: smart categories, rules, AI predictions
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { requireAuth, requireAuthWithPartner } from '../middleware/auth.middleware.js';
import { 
  insertCategorySchema, 
  updateCategorySchema,
  insertCategoryRuleSchema,
  updateCategoryRuleSchema 
} from '@shared/schema';
import { logger } from '../logger.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/categories
 * Get all categories for user
 */
router.get('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  
  // Repository loads categories with rules (smart categorization)
  const categories = await repositories.categories.findByUser(userId);
  
  res.json(categories);
}));

/**
 * GET /api/categories/:id
 * Get single category
 */
router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  const category = await repositories.categories.findById(id);
  
  if (!category) {
    return res.status(404).json({
      error: 'Category not found',
      message: 'Категория не найдена'
    });
  }

  // Security: Check ownership
  if (category.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  res.json(category);
}));

/**
 * POST /api/categories
 * Create new category
 */
router.post('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  const couple = (req as any).couple;

  const validated = insertCategorySchema.parse(req.body);

  const category = await repositories.categories.create({
    userId,
    partnerId: partner.id,
    coupleId: couple?.id || null,
    name: validated.name,
    type: validated.type,
    color: validated.color,
    icon: validated.icon,
    isSystem: false,
    isActive: true
  } as any);

  logger.info('Category created', {
    userId,
    categoryId: category.id,
    name: validated.name
  });

  res.status(201).json(category);
}));

/**
 * PUT /api/categories/:id
 * Update category
 */
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.categories.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Category not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Prevent editing system categories
  if (existing.isSystem) {
    return res.status(403).json({
      error: 'Cannot edit system category',
      message: 'Системные категории нельзя редактировать'
    });
  }

  const validated = updateCategorySchema.parse(req.body);
  const updated = await repositories.categories.update(id, validated as any);

  logger.info('Category updated', {
    userId,
    categoryId: id
  });

  res.json(updated);
}));

/**
 * DELETE /api/categories/:id
 * Delete category
 */
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.categories.findById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Category not found' });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Prevent deleting system categories
  if (existing.isSystem) {
    return res.status(403).json({
      error: 'Cannot delete system category',
      message: 'Системные категории нельзя удалять'
    });
  }

  await repositories.categories.delete(id);

  logger.info('Category deleted', {
    userId,
    categoryId: id
  });

  res.json({
    message: 'Категория удалена'
  });
}));

/**
 * GET /api/categories/:id/rules
 * Get category rules
 */
router.get('/:id/rules', requireAuth, asyncHandler(async (req, res) => {
  const categoryId = parseInt(req.params.id);
  
  const rules = await repositories.categories.findRulesByCategory(categoryId);
  
  res.json(rules);
}));

/**
 * POST /api/categories/:id/rules
 * Add rule to category
 */
router.post('/:id/rules', requireAuth, asyncHandler(async (req, res) => {
  const categoryId = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check category ownership
  const category = await repositories.categories.findById(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Category not found' });
  }

  if (category.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = insertCategoryRuleSchema.parse({
    ...req.body,
    categoryId
  });

  const rule = await repositories.categories.createRule(validated as any);

  logger.info('Category rule created', {
    userId,
    categoryId,
    ruleId: rule.id
  });

  res.status(201).json(rule);
}));

/**
 * PUT /api/categories/rules/:id
 * Update category rule
 */
router.put('/rules/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check access
  const existing = await repositories.categories.getRuleById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Rule not found' });
  }

  const category = await repositories.categories.findById(existing.categoryId);
  if (!category || category.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const validated = updateCategoryRuleSchema.parse(req.body);
  const updated = await repositories.categories.updateRule(id, validated as any);

  res.json(updated);
}));

/**
 * DELETE /api/categories/rules/:id
 * Delete category rule
 */
router.delete('/rules/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check access
  const existing = await repositories.categories.getRuleById(id);
  if (!existing) {
    return res.status(404).json({ error: 'Rule not found' });
  }

  const category = await repositories.categories.findById(existing.categoryId);
  if (!category || category.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await repositories.categories.deleteRule(id);

  res.json({
    message: 'Правило удалено'
  });
}));

/**
 * POST /api/categories/predict
 * AI-powered category prediction
 */
router.post('/predict', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { description, amount } = req.body;

  if (!description) {
    return res.status(400).json({
      error: 'Description required',
      message: 'Описание транзакции обязательно'
    });
  }

  // Use repository smart categorization with rules!
  const predictedCategory = await repositories.categories.matchDescription(description, userId);

  const predictions = predictedCategory ? [{
    categoryId: predictedCategory.id,
    categoryName: predictedCategory.name,
    confidence: 0.8
  }] : [];

  res.json({
    description,
    amount,
    predictions
  });
}));

/**
 * GET /api/categories/stats
 * Category usage statistics
 */
router.get('/stats', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const stats = await repositories.categories.getStats(userId);

  res.json(stats);
}));

export default router;
