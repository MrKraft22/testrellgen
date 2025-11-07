/**
 * Financial Analyzer Service
 * Calculates financial health metrics, predictions, goals progress, and anomalies
 */

import { db } from '../db.js';
import { dailyTransactions, goals, wallets, type DailyTransaction, type Goal } from '@shared/schema';
import { eq, and, gte, desc } from 'drizzle-orm';
import { logger } from '../logger.js';

export interface FinancialHealth {
  // Basic metrics
  monthlyIncome: number;
  monthlyExpenses: number;
  burnRate: number;
  savingsRate: number;
  
  // Forecasts
  daysUntilBroke: number | null;
  projectedBalance: number;
  
  // Categories
  topExpenseCategories: Array<{
    category: string;
    amount: number;
    percentage: number;
  }>;
  
  // Status
  status: 'healthy' | 'warning' | 'danger';
  
  // Predictions
  predictions: {
    nextMonthExpenses: number;
    trend: 'increasing' | 'stable' | 'decreasing';
    unusualCategories: Array<{
      category: string;
      expectedAmount: number;
      explanation: string;
    }>;
  };
  
  // Goals progress
  goalsProgress: Array<{
    goalName: string;
    targetAmount: number;
    currentAmount: number;
    progress: number;
    monthsRemaining: number;
    deadline: string;
    onTrack: boolean;
    requiredMonthlySaving: number;
  }>;
  
  // Anomalies
  anomalies: Array<{
    date: string;
    amount: number;
    category: string;
    description: string;
    explanation: string;
  }>;
}

export async function analyzeFinancialHealth(
  userId: number
): Promise<FinancialHealth | null> {
  try {
    // 1. Get transactions for last 3 months
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    
    const transactions = await db
      .select()
      .from(dailyTransactions)
      .where(
        and(
          eq(dailyTransactions.userId, userId),
          gte(dailyTransactions.date, threeMonthsAgo.toISOString().split('T')[0])
        )
      )
      .orderBy(desc(dailyTransactions.date));
    
    // Check sufficient data
    if (transactions.length < 10) {
      logger.info('Insufficient transactions for analysis', { userId, count: transactions.length });
      return null;
    }
    
    // 2. Split into income and expenses
    const incomeTransactions = transactions.filter(t => t.type === 'income');
    const expenseTransactions = transactions.filter(t => t.type === 'expense');
    
    const totalIncome = incomeTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
    const totalExpenses = expenseTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
    
    // 3. Monthly averages
    const monthlyIncome = totalIncome / 3;
    const monthlyExpenses = totalExpenses / 3;
    
    // 4. Burn Rate
    const burnRate = monthlyIncome - monthlyExpenses;
    
    // 5. Savings Rate
    const savingsRate = monthlyIncome > 0 ? (burnRate / monthlyIncome) * 100 : 0;
    
    // 6. Current Balance
    const userWallets = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId));
    
    const currentBalance = userWallets.reduce((sum, w) => sum + Number(w.balanceUsd || 0), 0);
    
    // 7. Days Until Broke
    let daysUntilBroke = null;
    if (burnRate < 0) {
      const dailyBurn = Math.abs(burnRate) / 30;
      daysUntilBroke = currentBalance > 0 ? Math.floor(currentBalance / dailyBurn) : 0;
    }
    
    // 8. Projected Balance (30 days)
    const projectedBalance = currentBalance + burnRate;
    
    // 9. Top Categories
    const categoryTotals = new Map<string, number>();
    expenseTransactions.forEach(t => {
      const cat = t.category || 'Без категории';
      categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + Number(t.amount));
    });
    
    const topExpenseCategories = Array.from(categoryTotals.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    
    // 10. Status
    let status: 'healthy' | 'warning' | 'danger';
    if (burnRate > 0) {
      status = 'healthy';
    } else if (burnRate > -0.2 * monthlyIncome) {
      status = 'warning';
    } else {
      status = 'danger';
    }
    
    // 11. Predictions
    const predictions = await predictNextMonth(expenseTransactions);
    
    // 12. Goals Progress
    const goalsProgress = await analyzeGoalsProgress(userId, monthlyIncome, savingsRate);
    
    // 13. Anomalies
    const anomalies = await detectAnomalies(expenseTransactions);
    
    logger.info('Financial health analyzed', {
      userId,
      status,
      burnRate,
      savingsRate: savingsRate.toFixed(1)
    });
    
    return {
      monthlyIncome,
      monthlyExpenses,
      burnRate,
      savingsRate,
      daysUntilBroke,
      projectedBalance,
      topExpenseCategories,
      status,
      predictions,
      goalsProgress,
      anomalies
    };
  } catch (error) {
    logger.error('Failed to analyze financial health', error as Error, { userId });
    throw error;
  }
}

async function predictNextMonth(recentTransactions: typeof dailyTransactions.$inferSelect[]) {
  // Group by categories and months
  const monthlyByCategory = new Map<string, number[]>();
  
  const last3Months = [0, 1, 2].map(i => {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  
  recentTransactions.forEach(t => {
    const month = t.date.substring(0, 7); // YYYY-MM
    const cat = t.category || 'Без категории';
    
    if (!monthlyByCategory.has(cat)) {
      monthlyByCategory.set(cat, [0, 0, 0]);
    }
    
    const idx = last3Months.indexOf(month);
    if (idx >= 0) {
      const amounts = monthlyByCategory.get(cat)!;
      amounts[idx] += Number(t.amount);
    }
  });
  
  // Predict for each category
  const categoryPredictions: any[] = [];
  let totalPredicted = 0;
  
  monthlyByCategory.forEach((amounts, category) => {
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    
    // Simple trend: compare last month with average
    const lastMonth = amounts[0];
    const trend = lastMonth - avg;
    const nextMonth = avg + trend * 0.5; // decaying trend
    
    totalPredicted += nextMonth;
    
    // Anomaly if > 30% from average
    if (nextMonth > avg * 1.3) {
      categoryPredictions.push({
        category,
        expectedAmount: nextMonth,
        explanation: `Обычно $${avg.toFixed(0)}, но ожидается $${nextMonth.toFixed(0)} (рост)`
      });
    }
  });
  
  // Overall trend
  const currentMonthTotal = recentTransactions
    .filter(t => t.date.startsWith(last3Months[0]))
    .reduce((sum, t) => sum + Number(t.amount), 0);
  
  let overallTrend: 'increasing' | 'stable' | 'decreasing' = 'stable';
  
  if (totalPredicted > currentMonthTotal * 1.1) {
    overallTrend = 'increasing';
  } else if (totalPredicted < currentMonthTotal * 0.9) {
    overallTrend = 'decreasing';
  }
  
  return {
    nextMonthExpenses: totalPredicted,
    trend: overallTrend,
    unusualCategories: categoryPredictions
  };
}

async function analyzeGoalsProgress(
  userId: number,
  monthlyIncome: number,
  savingsRate: number
) {
  // TODO: Implement goals progress tracking
  // For now, return empty array as goals are couple-based
  // and we need to implement proper user-goal relationship
  return [];
}

async function detectAnomalies(expenseTransactions: typeof dailyTransactions.$inferSelect[]) {
  const byCategory = new Map<string, number[]>();
  
  expenseTransactions.forEach(t => {
    const cat = t.category || 'Без категории';
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat)!.push(Number(t.amount));
  });
  
  const anomalies: any[] = [];
  
  // Find outliers for each category
  expenseTransactions.forEach(t => {
    const cat = t.category || 'Без категории';
    const amounts = byCategory.get(cat) || [];
    
    if (amounts.length < 3) return; // Not enough data
    
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const amount = Number(t.amount);
    
    // Anomaly if > 2x average
    if (amount > avg * 2) {
      anomalies.push({
        date: t.date,
        amount,
        category: cat,
        description: t.description || 'Без описания',
        explanation: `Обычно тратишь $${avg.toFixed(0)} на ${cat}, но здесь $${amount.toFixed(0)}`
      });
    }
  });
  
  return anomalies
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5); // top 5
}
