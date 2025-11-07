/**
 * Recurring Repository
 * Handles recurring transactions and schedules
 */

import { eq, and, lte, desc } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  recurringTransactions,
  type RecurringTransaction,
  type InsertRecurringTransaction,
  type UpdateRecurringTransaction,
} from '@shared/schema';

export class RecurringRepository extends BaseRepository<
  RecurringTransaction,
  InsertRecurringTransaction,
  UpdateRecurringTransaction
> {
  protected getTable() {
    return recurringTransactions;
  }

  protected getRepositoryName(): string {
    return 'RecurringRepository';
  }

  /**
   * Find recurring transactions by user
   */
  async findByUser(userId: number): Promise<RecurringTransaction[]> {
    try {
      return await this.db
        .select()
        .from(recurringTransactions)
        .where(eq(recurringTransactions.userId, userId))
        .orderBy(desc(recurringTransactions.createdAt));
    } catch (error) {
      this.logger.error('RecurringRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find active recurring transactions
   */
  async findActiveByUser(userId: number): Promise<RecurringTransaction[]> {
    try {
      return await this.db
        .select()
        .from(recurringTransactions)
        .where(
          and(
            eq(recurringTransactions.userId, userId),
            eq(recurringTransactions.isActive, true)
          )
        )
        .orderBy(desc(recurringTransactions.createdAt));
    } catch (error) {
      this.logger.error('RecurringRepository.findActiveByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find recurring transactions by couple
   */
  async findByCouple(coupleId: number): Promise<RecurringTransaction[]> {
    try {
      return await this.db
        .select()
        .from(recurringTransactions)
        .where(eq(recurringTransactions.coupleId, coupleId))
        .orderBy(desc(recurringTransactions.createdAt));
    } catch (error) {
      this.logger.error('RecurringRepository.findByCouple failed', error as Error, { coupleId });
      throw error;
    }
  }

  /**
   * Find recurring transactions due for processing
   * Returns transactions where nextOccurrence <= specified date
   */
  async findDue(date: string): Promise<RecurringTransaction[]> {
    try {
      return await this.db
        .select()
        .from(recurringTransactions)
        .where(
          and(
            eq(recurringTransactions.isActive, true),
            lte(recurringTransactions.nextOccurrence, date)
          )
        );
    } catch (error) {
      this.logger.error('RecurringRepository.findDue failed', error as Error, { date });
      throw error;
    }
  }

  /**
   * Update next occurrence after processing
   */
  async updateNextOccurrence(id: number, nextOccurrence: string): Promise<RecurringTransaction> {
    try {
      const [recurring] = await this.db
        .update(recurringTransactions)
        .set({ nextOccurrence })
        .where(eq(recurringTransactions.id, id))
        .returning();

      if (!recurring) {
        throw new Error(`Recurring transaction ${id} not found`);
      }

      this.logger.info('Next occurrence updated', { recurringId: id, nextOccurrence });

      return recurring;
    } catch (error) {
      this.logger.error('RecurringRepository.updateNextOccurrence failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Activate/deactivate recurring transaction
   */
  async setActive(id: number, isActive: boolean): Promise<RecurringTransaction> {
    try {
      const [recurring] = await this.db
        .update(recurringTransactions)
        .set({ isActive })
        .where(eq(recurringTransactions.id, id))
        .returning();

      if (!recurring) {
        throw new Error(`Recurring transaction ${id} not found`);
      }

      this.logger.info('Recurring transaction active status changed', {
        recurringId: id,
        isActive
      });

      return recurring;
    } catch (error) {
      this.logger.error('RecurringRepository.setActive failed', error as Error, { id, isActive });
      throw error;
    }
  }

  /**
   * Get recurring transactions by type
   */
  async findByType(userId: number, type: string): Promise<RecurringTransaction[]> {
    try {
      return await this.db
        .select()
        .from(recurringTransactions)
        .where(
          and(
            eq(recurringTransactions.userId, userId),
            eq(recurringTransactions.type, type)
          )
        )
        .orderBy(desc(recurringTransactions.createdAt));
    } catch (error) {
      this.logger.error('RecurringRepository.findByType failed', error as Error, {
        userId,
        type
      });
      throw error;
    }
  }

  /**
   * Get recurring transactions statistics
   */
  async getStats(userId: number): Promise<{
    totalRecurring: number;
    activeRecurring: number;
    byFrequency: Record<string, number>;
    totalMonthlyAmount: number;
  }> {
    try {
      const recurring = await this.findByUser(userId);

      const totalRecurring = recurring.length;
      const activeRecurring = recurring.filter(r => r.isActive).length;

      // Group by type  
      const byFrequency: Record<string, number> = {};
      recurring.forEach(r => {
        byFrequency[r.type] = (byFrequency[r.type] || 0) + 1;
      });

      // Calculate total monthly amount (convert all to monthly)
      const totalMonthlyAmount = recurring
        .filter(r => r.isActive)
        .reduce((sum, r) => {
          const amount = parseFloat(r.amount);
          const type = r.type;

          // Convert to monthly amount based on type
          let monthlyAmount = amount;
          if (type === 'monthly') {
            monthlyAmount = amount;
          } else if (type === 'weekly') {
            monthlyAmount = amount * 4;
          } else if (type === 'yearly') {
            monthlyAmount = amount / 12;
          }

          return sum + monthlyAmount;
        }, 0);

      return {
        totalRecurring,
        activeRecurring,
        byFrequency,
        totalMonthlyAmount
      };
    } catch (error) {
      this.logger.error('RecurringRepository.getStats failed', error as Error, { userId });
      throw error;
    }
  }
}
