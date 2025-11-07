/**
 * User Repository
 * Handles all database operations for users
 */

import { eq, and } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import { users, type User, type InsertUser, type UpdateUser } from '@shared/schema';

export class UserRepository extends BaseRepository<User, InsertUser, UpdateUser> {
  protected getTable() {
    return users;
  }

  protected getRepositoryName(): string {
    return 'UserRepository';
  }

  /**
   * Find user by email
   */
  async findByEmail(email: string): Promise<User | null> {
    try {
      const [user] = await this.db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      
      return user || null;
    } catch (error) {
      this.logger.error('UserRepository.findByEmail failed', error as Error, { email });
      throw error;
    }
  }

  /**
   * Find user by Telegram ID
   */
  async findByTelegramId(telegramId: string): Promise<User | null> {
    try {
      const [user] = await this.db
        .select()
        .from(users)
        .where(eq(users.telegramId, telegramId))
        .limit(1);
      
      return user || null;
    } catch (error) {
      this.logger.error('UserRepository.findByTelegramId failed', error as Error, { telegramId });
      throw error;
    }
  }

  /**
   * Find user by auth token (for Telegram authentication)
   */
  async findByAuthToken(token: string): Promise<User | null> {
    try {
      const [user] = await this.db
        .select()
        .from(users)
        .where(eq(users.authToken, token))
        .limit(1);
      
      return user || null;
    } catch (error) {
      this.logger.error('UserRepository.findByAuthToken failed', error as Error);
      throw error;
    }
  }

  /**
   * Check if email exists
   */
  async emailExists(email: string): Promise<boolean> {
    const user = await this.findByEmail(email);
    return user !== null;
  }

  /**
   * Update user's Telegram ID
   */
  async updateTelegramId(userId: number, telegramId: string): Promise<User> {
    try {
      const [user] = await this.db
        .update(users)
        .set({ telegramId })
        .where(eq(users.id, userId))
        .returning();
      
      if (!user) {
        throw new Error(`User ${userId} not found`);
      }
      
      this.logger.info('User Telegram ID updated', { userId, telegramId });
      return user;
    } catch (error) {
      this.logger.error('UserRepository.updateTelegramId failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Update user's onboarding status
   */
  async updateOnboardingStatus(
    userId: number,
    status: {
      hasSeenWelcomeTour?: boolean;
      hasSetupTelegram?: boolean;
      hasCreatedFirstGoal?: boolean;
      onboardingCompletedAt?: Date;
    }
  ): Promise<User> {
    try {
      const [user] = await this.db
        .update(users)
        .set(status)
        .where(eq(users.id, userId))
        .returning();
      
      if (!user) {
        throw new Error(`User ${userId} not found`);
      }
      
      this.logger.info('User onboarding status updated', { userId, status });
      return user;
    } catch (error) {
      this.logger.error('UserRepository.updateOnboardingStatus failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Get users with incomplete onboarding
   */
  async findUsersWithIncompleteOnboarding(): Promise<User[]> {
    try {
      return await this.db
        .select()
        .from(users)
        .where(
          and(
            eq(users.hasSeenWelcomeTour, false),
            eq(users.isEmailVerified, true)
          )
        );
    } catch (error) {
      this.logger.error('UserRepository.findUsersWithIncompleteOnboarding failed', error as Error);
      throw error;
    }
  }

  /**
   * Verify user's email
   */
  async verifyEmail(userId: number): Promise<User> {
    try {
      const [user] = await this.db
        .update(users)
        .set({ isEmailVerified: true })
        .where(eq(users.id, userId))
        .returning();
      
      if (!user) {
        throw new Error(`User ${userId} not found`);
      }
      
      this.logger.info('User email verified', { userId });
      return user;
    } catch (error) {
      this.logger.error('UserRepository.verifyEmail failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Update user's financial data
   */
  async updateFinancialData(
    userId: number,
    data: {
      activeIncome?: string;
      passiveIncome?: string;
      investmentReturns?: string;
      basicExpenses?: string;
      personalExpenses?: string;
      investments?: string;
    }
  ): Promise<User> {
    try {
      const [user] = await this.db
        .update(users)
        .set(data)
        .where(eq(users.id, userId))
        .returning();
      
      if (!user) {
        throw new Error(`User ${userId} not found`);
      }
      
      this.logger.info('User financial data updated', { userId });
      return user;
    } catch (error) {
      this.logger.error('UserRepository.updateFinancialData failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Get user statistics (for analytics)
   */
  async getUserStats(userId: number): Promise<{
    totalIncome: number;
    totalExpenses: number;
    netCapital: number;
  }> {
    try {
      const user = await this.findById(userId);
      
      if (!user) {
        throw new Error(`User ${userId} not found`);
      }
      
      const totalIncome = 
        parseFloat(user.activeIncome || '0') +
        parseFloat(user.passiveIncome || '0') +
        parseFloat(user.investmentReturns || '0');
      
      const totalExpenses =
        parseFloat(user.basicExpenses || '0') +
        parseFloat(user.personalExpenses || '0') +
        parseFloat(user.investments || '0');
      
      const netCapital = totalIncome - totalExpenses;
      
      return {
        totalIncome,
        totalExpenses,
        netCapital
      };
    } catch (error) {
      this.logger.error('UserRepository.getUserStats failed', error as Error, { userId });
      throw error;
    }
  }
}
