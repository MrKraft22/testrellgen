/**
 * Transactions Routes
 * Handles: CRUD operations, bulk actions, analytics
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { requireAuth, requireAuthWithPartner } from '../middleware/auth.middleware.js';
import { 
  createTransactionSchema, 
  updateTransactionSchema,
  bulkCreateTransactionsSchema,
  bulkDeleteTransactionsSchema 
} from '../validators/transaction.validators.js';
import { toUSD, calculateCapital } from '../utils/calculations.js';
import { formatDate } from '../utils/formatting.js';
import { logger } from '../logger.js';

const router = Router();

// Async handler wrapper
function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/transactions
 * Get all transactions for current user
 */
router.get('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const { partnerId } = (req as any).partner;
  const { startDate, endDate } = req.query;

  const userId = req.session.userId!;
  
  // Use repository with filters for date range
  const transactions = await repositories.transactions.findByUser(userId, {
    startDate: startDate as string | undefined,
    endDate: endDate as string | undefined
  });

  res.json(transactions);
}));

/**
 * GET /api/transactions/:id
 * Get single transaction
 */
router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const transaction = await repositories.transactions.findById(id);

  if (!transaction) {
    return res.status(404).json({
      error: 'Transaction not found',
      message: 'Транзакция не найдена'
    });
  }

  // Security: Verify ownership
  if (transaction.userId !== req.session.userId) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'У вас нет прав на просмотр этой транзакции'
    });
  }

  res.json(transaction);
}));

/**
 * POST /api/transactions
 * Create new transaction
 */
router.post('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;

  // Validate with Zod
  const validated = createTransactionSchema.parse(req.body);

  // Convert to USD if needed
  let amountUSD = validated.amount;
  if (validated.originalCurrency && validated.originalCurrency !== 'USD') {
    amountUSD = toUSD(validated.amount, validated.originalCurrency);
  }

  const transaction = await repositories.transactions.create({
    userId,
    amount: amountUSD,
    description: validated.description,
    category: validated.category,
    type: validated.category, // Use category as type for now
    date: validated.date,
    originalAmount: validated.originalAmount,
    originalCurrency: validated.originalCurrency || 'USD',
    exchangeRate: validated.exchangeRate,
    walletId: validated.walletId,
    notes: validated.notes,
  } as any);

  logger.info('Transaction created', {
    userId,
    transactionId: transaction.id,
    amount: amountUSD,
    category: validated.category
  });

  res.status(201).json(transaction);
}));

/**
 * PUT /api/transactions/:id
 * Update transaction
 */
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.transactions.findById(id);
  if (!existing) {
    return res.status(404).json({
      error: 'Transaction not found'
    });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'У вас нет прав на изменение этой транзакции'
    });
  }

  // Validate with Zod
  const validated = updateTransactionSchema.parse(req.body);

  const updated = await repositories.transactions.update(id, validated as any);

  logger.info('Transaction updated', {
    userId,
    transactionId: id
  });

  res.json(updated);
}));

/**
 * DELETE /api/transactions/:id
 * Delete transaction
 */
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const existing = await repositories.transactions.findById(id);
  if (!existing) {
    return res.status(404).json({
      error: 'Transaction not found'
    });
  }

  if (existing.userId !== userId) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'У вас нет прав на удаление этой транзакции'
    });
  }

  await repositories.transactions.delete(id);

  logger.info('Transaction deleted', {
    userId,
    transactionId: id
  });

  res.json({
    message: 'Транзакция удалена'
  });
}));

/**
 * POST /api/transactions/bulk
 * Bulk create transactions
 */
router.post('/bulk', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const partner = (req as any).partner;

  // Validate
  const validated = bulkCreateTransactionsSchema.parse(req.body);

  // Prepare transactions for bulk create
  const transactionsToCreate = validated.transactions.map((txData: any) => {
    // Convert to USD
    let amountUSD = txData.amount;
    if (txData.originalCurrency && txData.originalCurrency !== 'USD') {
      amountUSD = toUSD(txData.amount, txData.originalCurrency);
    }

    return {
      userId,
      amount: amountUSD,
      type: txData.category, // Use category as type
      description: txData.description,
      category: txData.category,
      date: txData.date,
      originalAmount: txData.originalAmount,
      originalCurrency: txData.originalCurrency || 'USD',
      exchangeRate: txData.exchangeRate,
    };
  });

  // Use bulk create from repository
  const created = await repositories.transactions.createBulk(transactionsToCreate as any);

  logger.info('Bulk transactions created', {
    userId,
    count: created.length
  });

  res.status(201).json({
    message: `Создано ${created.length} транзакций`,
    transactions: created
  });
}));

/**
 * DELETE /api/transactions/bulk
 * Bulk delete transactions
 */
router.delete('/bulk', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;

  const validated = bulkDeleteTransactionsSchema.parse(req.body);

  // ✅ FIX N+1: Batch verify ownership with ONE query!
  const existingTransactions = await repositories.transactions.findManyByIds(validated.transactionIds);
  
  // Filter to only user's transactions
  const idsToDelete = existingTransactions
    .filter(t => t.userId === userId)
    .map(t => t.id);

  // Use bulk delete from repository
  await repositories.transactions.deleteBulk(idsToDelete);
  const deleted = idsToDelete.length;

  logger.info('Bulk transactions deleted', {
    userId,
    count: deleted
  });

  res.json({
    message: `Удалено ${deleted} транзакций`,
    deletedCount: deleted
  });
}));

/**
 * GET /api/transactions/summary
 * Get transactions summary/statistics
 */
router.get('/summary', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { period = 'month' } = req.query;

  // Get transactions for period
  const transactions = await repositories.transactions.findByUser(userId);

  // Calculate summary
  const income = transactions
    .filter((t: any) => t.category === 'income')
    .reduce((sum: number, t: any) => sum + parseFloat(t.amount.toString()), 0);

  const expenses = transactions
    .filter((t: any) => t.category === 'expense')
    .reduce((sum: number, t: any) => sum + parseFloat(t.amount.toString()), 0);

  const savings = income - expenses;

  res.json({
    period,
    income,
    expenses,
    savings,
    transactionCount: transactions.length,
    avgTransactionAmount: transactions.length > 0
      ? (income + expenses) / transactions.length
      : 0
  });
}));

/**
 * GET /api/transactions/export
 * Export transactions to CSV/JSON
 */
router.get('/export', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { format = 'json', startDate, endDate } = req.query;

  const transactions = await repositories.transactions.findByUser(userId, {
    startDate: startDate as string | undefined,
    endDate: endDate as string | undefined
  });

  if (format === 'csv') {
    // CSV export
    const csv = [
      'Date,Description,Category,Amount,Currency',
      ...transactions.map((t: any) =>
        `${t.date},${t.description},${t.category},${t.amount},USD`
      )
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=transactions-${formatDate(new Date())}.csv`);
    res.send(csv);
  } else {
    // JSON export
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=transactions-${formatDate(new Date())}.json`);
    res.json(transactions);
  }
}));

export default router;
