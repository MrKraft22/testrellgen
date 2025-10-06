import { storage } from './storage';
import { DailyTransaction } from '@shared/schema';
import { Decimal } from 'decimal.js';
import { logger } from './logger';

interface PeriodStats {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  transactionCount: number;
  avgDailyExpense: number;
  topCategories: { category: string; amount: number; percentage: number }[];
  dayByDayExpenses: { date: string; amount: number }[];
}

interface ComparisonStats {
  current: PeriodStats;
  previous: PeriodStats;
  changes: {
    incomeChange: number;
    expensesChange: number;
    balanceChange: number;
    incomeChangePercent: number;
    expensesChangePercent: number;
  };
}

interface TrendAnalysis {
  weekdayPattern: { day: string; avgExpense: number }[];
  monthlyTrend: { month: string; totalExpenses: number; trend: 'up' | 'down' | 'stable' }[];
  spendingVelocity: 'increasing' | 'decreasing' | 'stable';
  topSpendingDays: { date: string; amount: number; description: string }[];
}

interface CategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
  transactionCount: number;
  avgTransactionAmount: number;
  trend: 'up' | 'down' | 'stable';
}

export class AnalyticsService {
  private storage: typeof storage;
  
  constructor(storageInstance: typeof storage) {
    this.storage = storageInstance;
  }
  
  async getMonthStats(partnerId: number, year: number, month: number): Promise<PeriodStats> {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0);
      
      const transactions = await this.getTransactionsInPeriod(
        partnerId,
        this.formatDate(startDate),
        this.formatDate(endDate)
      );

      return this.calculatePeriodStats(transactions, startDate, endDate);
    } catch (error) {
      logger.error('Error getting month stats', error as Error);
      throw error;
    }
  }

  async getYearStats(partnerId: number, year: number): Promise<PeriodStats> {
    try {
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31);
      
      const transactions = await this.getTransactionsInPeriod(
        partnerId,
        this.formatDate(startDate),
        this.formatDate(endDate)
      );

      return this.calculatePeriodStats(transactions, startDate, endDate);
    } catch (error) {
      logger.error('Error getting year stats', error as Error);
      throw error;
    }
  }

  async comparePeriods(
    partnerId: number,
    currentStart: string,
    currentEnd: string,
    previousStart: string,
    previousEnd: string
  ): Promise<ComparisonStats> {
    try {
      const currentTransactions = await this.getTransactionsInPeriod(partnerId, currentStart, currentEnd);
      const previousTransactions = await this.getTransactionsInPeriod(partnerId, previousStart, previousEnd);

      const current = this.calculatePeriodStats(currentTransactions, new Date(currentStart), new Date(currentEnd));
      const previous = this.calculatePeriodStats(previousTransactions, new Date(previousStart), new Date(previousEnd));

      const incomeChange = current.totalIncome - previous.totalIncome;
      const expensesChange = current.totalExpenses - previous.totalExpenses;
      const balanceChange = current.balance - previous.balance;

      const incomeChangePercent = previous.totalIncome > 0 
        ? ((incomeChange / previous.totalIncome) * 100) 
        : 0;
      const expensesChangePercent = previous.totalExpenses > 0 
        ? ((expensesChange / previous.totalExpenses) * 100) 
        : 0;

      return {
        current,
        previous,
        changes: {
          incomeChange,
          expensesChange,
          balanceChange,
          incomeChangePercent,
          expensesChangePercent,
        },
      };
    } catch (error) {
      logger.error('Error comparing periods', error as Error);
      throw error;
    }
  }

  async getTrends(partnerId: number, months: number = 3): Promise<TrendAnalysis> {
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - months);

      const transactions = await this.getTransactionsInPeriod(
        partnerId,
        this.formatDate(startDate),
        this.formatDate(endDate)
      );

      const expenses = transactions.filter(t => t.type === 'expense');

      const weekdayPattern = this.calculateWeekdayPattern(expenses);
      const monthlyTrend = this.calculateMonthlyTrend(expenses);
      const spendingVelocity = this.calculateSpendingVelocity(expenses);
      const topSpendingDays = this.getTopSpendingDays(expenses, 5);

      return {
        weekdayPattern,
        monthlyTrend,
        spendingVelocity,
        topSpendingDays,
      };
    } catch (error) {
      logger.error('Error getting trends', error as Error);
      throw error;
    }
  }

  async getCategoryBreakdown(partnerId: number, startDate: string, endDate: string): Promise<CategoryBreakdown[]> {
    try {
      const transactions = await this.getTransactionsInPeriod(partnerId, startDate, endDate);
      const expenses = transactions.filter(t => t.type === 'expense');

      const categoryMap = new Map<string, { total: number; count: number; transactions: DailyTransaction[] }>();

      for (const transaction of expenses) {
        const category = transaction.category || 'Разное';
        const existing = categoryMap.get(category) || { total: 0, count: 0, transactions: [] };
        
        existing.total += parseFloat(transaction.amount);
        existing.count += 1;
        existing.transactions.push(transaction);
        
        categoryMap.set(category, existing);
      }

      const totalExpenses = expenses.reduce((sum, t) => sum + parseFloat(t.amount), 0);

      const breakdown: CategoryBreakdown[] = [];

      for (const [category, data] of Array.from(categoryMap.entries())) {
        const percentage = totalExpenses > 0 ? (data.total / totalExpenses) * 100 : 0;
        const avgTransactionAmount = data.total / data.count;
        
        const trend = await this.calculateCategoryTrend(partnerId, category, startDate);

        breakdown.push({
          category,
          amount: data.total,
          percentage,
          transactionCount: data.count,
          avgTransactionAmount,
          trend,
        });
      }

      return breakdown.sort((a, b) => b.amount - a.amount);
    } catch (error) {
      logger.error('Error getting category breakdown', error as Error);
      throw error;
    }
  }

  private async getTransactionsInPeriod(
    partnerId: number,
    startDate: string,
    endDate: string
  ): Promise<DailyTransaction[]> {
    return await this.storage.getDailyTransactions(partnerId, startDate, endDate);
  }

  private calculatePeriodStats(
    transactions: DailyTransaction[],
    startDate: Date,
    endDate: Date
  ): PeriodStats {
    const income = transactions.filter(t => t.type === 'income');
    const expenses = transactions.filter(t => t.type === 'expense');

    const totalIncome = income.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const totalExpenses = expenses.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const balance = totalIncome - totalExpenses;

    const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const avgDailyExpense = totalExpenses / daysDiff;

    const categoryMap = new Map<string, number>();
    for (const transaction of expenses) {
      const category = transaction.category || 'Разное';
      categoryMap.set(category, (categoryMap.get(category) || 0) + parseFloat(transaction.amount));
    }

    const topCategories = Array.from(categoryMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const dayByDayMap = new Map<string, number>();
    for (const transaction of expenses) {
      const amount = dayByDayMap.get(transaction.date) || 0;
      dayByDayMap.set(transaction.date, amount + parseFloat(transaction.amount));
    }

    const dayByDayExpenses = Array.from(dayByDayMap.entries())
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalIncome,
      totalExpenses,
      balance,
      transactionCount: transactions.length,
      avgDailyExpense,
      topCategories,
      dayByDayExpenses,
    };
  }

  private calculateWeekdayPattern(expenses: DailyTransaction[]): { day: string; avgExpense: number }[] {
    const weekdays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    const weekdayMap = new Map<number, { total: number; count: number }>();

    for (const transaction of expenses) {
      const date = new Date(transaction.date);
      const dayOfWeek = date.getDay();
      const existing = weekdayMap.get(dayOfWeek) || { total: 0, count: 0 };
      
      existing.total += parseFloat(transaction.amount);
      existing.count += 1;
      
      weekdayMap.set(dayOfWeek, existing);
    }

    const pattern = [];
    for (let i = 0; i < 7; i++) {
      const data = weekdayMap.get(i) || { total: 0, count: 1 };
      pattern.push({
        day: weekdays[i],
        avgExpense: data.total / data.count,
      });
    }

    return pattern;
  }

  private calculateMonthlyTrend(expenses: DailyTransaction[]): { month: string; totalExpenses: number; trend: 'up' | 'down' | 'stable' }[] {
    const monthMap = new Map<string, number>();

    for (const transaction of expenses) {
      const date = new Date(transaction.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthMap.set(monthKey, (monthMap.get(monthKey) || 0) + parseFloat(transaction.amount));
    }

    const sorted = Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

    return sorted.map(([monthKey, totalExpenses], index) => {
      const [year, month] = monthKey.split('-');
      const monthName = `${monthNames[parseInt(month) - 1]} ${year}`;
      
      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (index > 0) {
        const prevTotal = sorted[index - 1][1];
        const change = ((totalExpenses - prevTotal) / prevTotal) * 100;
        if (change > 5) trend = 'up';
        else if (change < -5) trend = 'down';
      }

      return { month: monthName, totalExpenses, trend };
    });
  }

  private calculateSpendingVelocity(expenses: DailyTransaction[]): 'increasing' | 'decreasing' | 'stable' {
    if (expenses.length < 10) return 'stable';

    const sorted = expenses.slice().sort((a, b) => a.date.localeCompare(b.date));
    const midPoint = Math.floor(sorted.length / 2);
    
    const firstHalf = sorted.slice(0, midPoint);
    const secondHalf = sorted.slice(midPoint);

    const firstTotal = firstHalf.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const secondTotal = secondHalf.reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const avgFirst = firstTotal / firstHalf.length;
    const avgSecond = secondTotal / secondHalf.length;

    const change = ((avgSecond - avgFirst) / avgFirst) * 100;

    if (change > 10) return 'increasing';
    if (change < -10) return 'decreasing';
    return 'stable';
  }

  private getTopSpendingDays(expenses: DailyTransaction[], limit: number): { date: string; amount: number; description: string }[] {
    const dayMap = new Map<string, { amount: number; transactions: DailyTransaction[] }>();

    for (const transaction of expenses) {
      const existing = dayMap.get(transaction.date) || { amount: 0, transactions: [] };
      existing.amount += parseFloat(transaction.amount);
      existing.transactions.push(transaction);
      dayMap.set(transaction.date, existing);
    }

    return Array.from(dayMap.entries())
      .map(([date, data]) => ({
        date,
        amount: data.amount,
        description: data.transactions.map(t => t.description).join(', ').substring(0, 100),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, limit);
  }

  private async calculateCategoryTrend(partnerId: number, category: string, currentDate: string): Promise<'up' | 'down' | 'stable'> {
    try {
      const currentMonth = new Date(currentDate);
      const previousMonth = new Date(currentMonth);
      previousMonth.setMonth(previousMonth.getMonth() - 1);

      const currentMonthStart = this.formatDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1));
      const currentMonthEnd = this.formatDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0));
      
      const previousMonthStart = this.formatDate(new Date(previousMonth.getFullYear(), previousMonth.getMonth(), 1));
      const previousMonthEnd = this.formatDate(new Date(previousMonth.getFullYear(), previousMonth.getMonth() + 1, 0));

      const currentTransactions = await this.getTransactionsInPeriod(partnerId, currentMonthStart, currentMonthEnd);
      const previousTransactions = await this.getTransactionsInPeriod(partnerId, previousMonthStart, previousMonthEnd);

      const currentCategoryTotal = currentTransactions
        .filter(t => t.type === 'expense' && (t.category || 'Разное') === category)
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);

      const previousCategoryTotal = previousTransactions
        .filter(t => t.type === 'expense' && (t.category || 'Разное') === category)
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);

      if (previousCategoryTotal === 0) return 'stable';

      const change = ((currentCategoryTotal - previousCategoryTotal) / previousCategoryTotal) * 100;

      if (change > 10) return 'up';
      if (change < -10) return 'down';
      return 'stable';
    } catch (error) {
      logger.error('Error calculating category trend', error as Error);
      return 'stable';
    }
  }

  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }
}

export const analyticsService = new AnalyticsService(storage);
