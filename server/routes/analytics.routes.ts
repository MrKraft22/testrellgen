/**
 * Analytics Routes
 * Handles: AI insights, reports, predictions, trends
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { requireAuth, requireAuthWithPartner, requireAuthWithCouple } from '../middleware/auth.middleware.js';
// TODO: import { getAIAdvice } from '../ai-service.js'; // Not exported yet
import { calculateAverage } from '../utils/calculations.js';
import { formatCompactNumber } from '../utils/formatting.js';
// TODO: import { formatCurrency } from '../utils/formatting.js'; // Not exported yet
import { logger } from '../logger.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

// TODO: Move to utils/formatting.ts
const formatCurrency = (amount: number, currency: string) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency
  }).format(amount);
};

// TODO: Move to ai-service.ts
const getAIAdvice = async (userId: number, context: any) => {
  return {
    advice: 'AI advice feature coming soon',
    confidence: 0.5
  };
};

/**
 * GET /api/analytics/overview
 * Get financial overview and key metrics
 */
router.get('/overview', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { period = 'month' } = req.query;

  // Get user data
  const user = await repositories.users.findById(userId);
  const couple = await repositories.couples.findByUser(userId);
  
  if (!couple) {
    return res.status(404).json({ error: 'Couple not found' });
  }

  // ✅ Use repository method - no N+1!
  const transactions = await repositories.transactions.findByCouple(couple.id);

  // Calculate metrics
  const income = transactions
    .filter((t: any) => parseFloat(t.amount) > 0)
    .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0);

  const expenses = transactions
    .filter((t: any) => parseFloat(t.amount) < 0)
    .reduce((sum: number, t: any) => sum + Math.abs(parseFloat(t.amount)), 0);

  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  res.json({
    period,
    overview: {
      income,
      expenses,
      savings,
      savingsRate: savingsRate.toFixed(2),
      transactionCount: transactions.length
    },
    formatted: {
      income: formatCurrency(income, 'USD'),
      expenses: formatCurrency(expenses, 'USD'),
      savings: formatCurrency(savings, 'USD')
    }
  });
}));

/**
 * GET /api/analytics/trends
 * Get spending trends and patterns
 */
router.get('/trends', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const couple = await repositories.couples.findByUser(userId);
  
  if (!couple) {
    return res.status(404).json({ error: 'Couple not found' });
  }

  const transactions = await repositories.transactions.findByCouple(couple.id);

  // Group by category
  const categoryTotals: Record<string, number> = {};
  transactions.forEach((t: any) => {
    const category = t.category || 'uncategorized';
    const amount = Math.abs(parseFloat(t.amount));
    categoryTotals[category] = (categoryTotals[category] || 0) + amount;
  });

  // Sort by amount
  const topCategories = Object.entries(categoryTotals)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([category, total]) => ({
      category,
      total,
      formatted: formatCurrency(total, 'USD')
    }));

  res.json({
    trends: {
      topCategories,
      totalCategories: Object.keys(categoryTotals).length
    }
  });
}));

/**
 * GET /api/analytics/categories
 * Category-wise analysis
 */
router.get('/categories', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const couple = await repositories.couples.findByUser(userId);
  
  if (!couple) {
    return res.status(404).json({ error: 'Couple not found' });
  }

  const stats = await repositories.categories.getStats(userId);

  res.json({
    stats,
    totalCategories: stats.totalCategories
  });
}));

/**
 * GET /api/analytics/predictions
 * AI-powered financial predictions
 */
router.get('/predictions', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const couple = await repositories.couples.findByUser(userId);
  
  if (!couple) {
    return res.status(404).json({ error: 'Couple not found' });
  }

  // Get recent transactions
  const transactions = await repositories.transactions.findByCouple(couple.id);
  
  // Calculate average spending
  const expenses = transactions
    .filter((t: any) => parseFloat(t.amount) < 0)
    .map((t: any) => Math.abs(parseFloat(t.amount)));
  
  const avgMonthlyExpenses = expenses.length > 0 
    ? expenses.reduce((sum: number, val: number) => sum + val, 0) / expenses.length 
    : 0;

  // Simple prediction (in production, use ML model)
  const nextMonthPrediction = avgMonthlyExpenses * 1.05; // 5% growth assumption

  res.json({
    predictions: {
      nextMonthExpenses: nextMonthPrediction,
      confidence: 0.75,
      formatted: formatCurrency(nextMonthPrediction, 'USD')
    },
    basedOn: {
      transactionCount: transactions.length,
      avgMonthlyExpenses
    }
  });
}));

/**
 * POST /api/analytics/ai-advice
 * Get personalized AI financial advice
 */
router.post('/ai-advice', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { question, context } = req.body;

  if (!question) {
    return res.status(400).json({
      error: 'Question required',
      message: 'Вопрос обязателен'
    });
  }

  // Get user financial data
  const user = await repositories.users.findById(userId);
  const couple = await repositories.couples.findByUser(userId);
  
  if (!couple) {
    return res.status(404).json({ error: 'Couple not found' });
  }

  const transactions = await repositories.transactions.findByCouple(couple.id);

  // Build context for AI
  const financialContext = {
    question,
    userData: {
      income: user?.activeIncome,
      expenses: user?.basicExpenses,
      recentTransactions: transactions.slice(0, 10)
    },
    additionalContext: context
  };

  // Get AI advice
  const advice = await getAIAdvice(userId, financialContext);

  logger.info('AI advice requested', {
    userId,
    question: question.substring(0, 50)
  });

  res.json({
    question,
    advice,
    timestamp: new Date().toISOString()
  });
}));

/**
 * GET /api/analytics/reports
 * Get available financial reports
 */
router.get('/reports', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;

  // Get recent reports (placeholder)
  const reports = [
    {
      id: 1,
      title: 'Monthly Financial Summary',
      type: 'monthly',
      period: '2024-10',
      generatedAt: new Date().toISOString()
    }
  ];

  res.json({ reports });
}));

/**
 * POST /api/analytics/reports/generate
 * Generate new financial report
 */
router.post('/reports/generate', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { reportType, period } = req.body;

  if (!reportType) {
    return res.status(400).json({
      error: 'Report type required',
      message: 'Тип отчёта обязателен'
    });
  }

  // Generate report (placeholder)
  const report = {
    id: Date.now(),
    userId,
    reportType,
    period: period || new Date().toISOString().substring(0, 7),
    status: 'generated',
    generatedAt: new Date().toISOString()
  };

  logger.info('Report generated', {
    userId,
    reportType
  });

  res.status(201).json({
    report,
    message: 'Отчёт сгенерирован'
  });
}));

/**
 * GET /api/analytics/export
 * Export analytics data
 */
router.get('/export', requireAuthWithCouple, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const { format = 'json' } = req.query;

  const couple = await repositories.couples.findByUser(userId);
  if (!couple) {
    return res.status(404).json({ error: 'Couple not found' });
  }

  const transactions = await repositories.transactions.findByCouple(couple.id);

  // Calculate analytics
  const analytics = {
    totalTransactions: transactions.length,
    totalIncome: transactions
      .filter((t: any) => parseFloat(t.amount) > 0)
      .reduce((sum: number, t: any) => sum + parseFloat(t.amount), 0),
    totalExpenses: transactions
      .filter((t: any) => parseFloat(t.amount) < 0)
      .reduce((sum: number, t: any) => sum + Math.abs(parseFloat(t.amount)), 0),
    exportedAt: new Date().toISOString()
  };

  if (format === 'csv') {
    // CSV format
    const csv = `Total Transactions,Total Income,Total Expenses\n${analytics.totalTransactions},${analytics.totalIncome},${analytics.totalExpenses}`;
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=analytics.csv');
    res.send(csv);
  } else {
    // JSON format
    res.json(analytics);
  }
}));

export default router;
