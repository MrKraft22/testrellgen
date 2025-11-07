/**
 * Transaction Repository
 * Handles all database operations for daily transactions
 */

import { eq, and, gte, lte, desc, sql, inArray } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import { 
  dailyTransactions,
  couples,
  type DailyTransaction, 
  type InsertDailyTransaction, 
  type UpdateDailyTransaction 
} from '@shared/schema';

export interface TransactionFilters {
  userId?: number;
  partnerId?: number;
  startDate?: string;
  endDate?: string;
  category?: string;
  type?: 'income' | 'expense';
  minAmount?: number;
  maxAmount?: number;
}

export class TransactionRepository extends BaseRepository<
  DailyTransaction,
  InsertDailyTransaction,
  UpdateDailyTransaction
> {
  protected getTable() {
    return dailyTransactions;
  }

  protected getRepositoryName(): string {
    return 'TransactionRepository';
  }

  /**
   * Find transactions by user with filters
   * Optimized query with proper filtering
   */
  async findByUser(
    userId: number,
    filters?: TransactionFilters
  ): Promise<DailyTransaction[]> {
    try {
      const conditions: any[] = [eq(dailyTransactions.userId, userId)];

      if (filters?.partnerId) {
        conditions.push(eq(dailyTransactions.partnerId, filters.partnerId));
      }

      if (filters?.startDate) {
        conditions.push(gte(dailyTransactions.date, filters.startDate));
      }

      if (filters?.endDate) {
        conditions.push(lte(dailyTransactions.date, filters.endDate));
      }

      if (filters?.category) {
        conditions.push(eq(dailyTransactions.category, filters.category));
      }

      if (filters?.type === 'income') {
        conditions.push(sql`${dailyTransactions.amount} > 0`);
      } else if (filters?.type === 'expense') {
        conditions.push(sql`${dailyTransactions.amount} < 0`);
      }

      const transactions = await this.db
        .select()
        .from(dailyTransactions)
        .where(and(...conditions))
        .orderBy(desc(dailyTransactions.date), desc(dailyTransactions.createdAt));

      return transactions;
    } catch (error) {
      this.logger.error('TransactionRepository.findByUser failed', error as Error, { 
        userId, 
        filters 
      });
      throw error;
    }
  }

  /**
   * Create multiple transactions in bulk
   * Uses transaction for atomicity
   */
  async createBulk(transactions: InsertDailyTransaction[]): Promise<DailyTransaction[]> {
    try {
      const result = await this.transaction(async (tx) => {
        return await tx
          .insert(dailyTransactions)
          .values(transactions as any)
          .returning();
      });

      this.logger.info('Bulk transactions created', {
        count: transactions.length
      });

      return result;
    } catch (error) {
      this.logger.error('TransactionRepository.createBulk failed', error as Error, {
        count: transactions.length
      });
      throw error;
    }
  }

  /**
   * Delete multiple transactions in bulk
   */
  async deleteBulk(ids: number[]): Promise<void> {
    try {
      await this.db
        .delete(dailyTransactions)
        .where(inArray(dailyTransactions.id, ids));

      this.logger.info('Bulk transactions deleted', {
        count: ids.length
      });
    } catch (error) {
      this.logger.error('TransactionRepository.deleteBulk failed', error as Error, {
        ids
      });
      throw error;
    }
  }

  /**
   * Get transaction statistics by category
   * Solves N+1 problem with aggregation
   */
  async getStatsByCategory(userId: number, period?: {
    startDate: string;
    endDate: string;
  }): Promise<Array<{
    category: string;
    totalAmount: number;
    transactionCount: number;
    avgAmount: number;
  }>> {
    try {
      const conditions: any[] = [eq(dailyTransactions.userId, userId)];

      if (period) {
        conditions.push(
          gte(dailyTransactions.date, period.startDate),
          lte(dailyTransactions.date, period.endDate)
        );
      }

      const stats = await this.db
        .select({
          category: dailyTransactions.category,
          totalAmount: sql<number>`SUM(${dailyTransactions.amount})`,
          transactionCount: sql<number>`COUNT(*)`,
          avgAmount: sql<number>`AVG(${dailyTransactions.amount})`
        })
        .from(dailyTransactions)
        .where(and(...conditions))
        .groupBy(dailyTransactions.category);

      return stats.map(s => ({
        category: s.category || 'uncategorized',
        totalAmount: Number(s.totalAmount),
        transactionCount: Number(s.transactionCount),
        avgAmount: Number(s.avgAmount)
      }));
    } catch (error) {
      this.logger.error('TransactionRepository.getStatsByCategory failed', error as Error, {
        userId
      });
      throw error;
    }
  }

  /**
   * Get monthly summary for a user
   * Optimized aggregation query
   */
  async getMonthlySummary(userId: number, year: number, month: number): Promise<{
    totalIncome: number;
    totalExpense: number;
    transactionCount: number;
    categories: string[];
  }> {
    try {
      const startDate = `${year}-${month.toString().padStart(2, '0')}-01`;
      const endDate = `${year}-${month.toString().padStart(2, '0')}-31`;

      const transactions = await this.findByUser(userId, {
        startDate,
        endDate
      });

      const totalIncome = transactions
        .filter(t => parseFloat(t.amount) > 0)
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);

      const totalExpense = Math.abs(
        transactions
          .filter(t => parseFloat(t.amount) < 0)
          .reduce((sum, t) => sum + parseFloat(t.amount), 0)
      );

      const categories = Array.from(new Set(transactions.map(t => t.category).filter(Boolean)));

      return {
        totalIncome,
        totalExpense,
        transactionCount: transactions.length,
        categories: categories as string[]
      };
    } catch (error) {
      this.logger.error('TransactionRepository.getMonthlySummary failed', error as Error, {
        userId,
        year,
        month
      });
      throw error;
    }
  }

  /**
   * Get recent transactions (for dashboard)
   */
  async getRecent(userId: number, limit: number = 10): Promise<DailyTransaction[]> {
    try {
      return await this.db
        .select()
        .from(dailyTransactions)
        .where(eq(dailyTransactions.userId, userId))
        .orderBy(desc(dailyTransactions.createdAt))
        .limit(limit);
    } catch (error) {
      this.logger.error('TransactionRepository.getRecent failed', error as Error, {
        userId,
        limit
      });
      throw error;
    }
  }

  /**
   * Find transactions by couple ID
   * ✅ OPTIMIZED: Single query with OR condition for both users
   */
  async findByCouple(coupleId: number, limit?: number): Promise<DailyTransaction[]> {
    try {
      // Get couple first to find user IDs
      const [couple] = await this.db
        .select()
        .from(couples)
        .where(eq(couples.id, coupleId))
        .limit(1);

      if (!couple) {
        return [];
      }

      const userIds: number[] = [];
      if (couple.userAId) userIds.push(couple.userAId);
      if (couple.userBId) userIds.push(couple.userBId);

      if (userIds.length === 0) {
        return [];
      }

      // Batch query for both users' transactions
      let query = this.db
        .select()
        .from(dailyTransactions)
        .where(inArray(dailyTransactions.userId, userIds))
        .orderBy(desc(dailyTransactions.date), desc(dailyTransactions.createdAt));

      if (limit) {
        query = query.limit(limit) as any;
      }

      return await query;
    } catch (error) {
      this.logger.error('TransactionRepository.findByCouple failed', error as Error, {
        coupleId,
        limit
      });
      throw error;
    }
  }

  /**
   * Batch verify ownership for multiple transaction IDs
   * ✅ OPTIMIZED: Single query instead of N queries
   */
  async findManyByIds(ids: number[]): Promise<DailyTransaction[]> {
    try {
      if (ids.length === 0) {
        return [];
      }

      return await this.db
        .select()
        .from(dailyTransactions)
        .where(inArray(dailyTransactions.id, ids));
    } catch (error) {
      this.logger.error('TransactionRepository.findManyByIds failed', error as Error, {
        count: ids.length
      });
      throw error;
    }
  }
}
