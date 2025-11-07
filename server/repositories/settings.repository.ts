/**
 * Settings Repository
 * Handles user settings operations
 */

import { eq } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  userSettings,
  type UserSettings,
  type InsertUserSettings,
  type UpdateUserSettings,
} from '@shared/schema';

export class SettingsRepository extends BaseRepository<UserSettings, InsertUserSettings, UpdateUserSettings> {
  protected getTable() {
    return userSettings;
  }

  protected getRepositoryName(): string {
    return 'SettingsRepository';
  }

  /**
   * Find settings by user
   * Returns the user's settings or null if not found
   */
  async findByUser(userId: number): Promise<UserSettings | null> {
    try {
      const [settings] = await this.db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);

      return settings || null;
    } catch (error) {
      this.logger.error('SettingsRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Create or update user settings
   * If settings exist, updates them; otherwise creates new
   */
  async upsert(userId: number, data: Partial<InsertUserSettings>): Promise<UserSettings> {
    try {
      const existing = await this.findByUser(userId);

      if (existing) {
        // Update existing settings
        const [updated] = await this.db
          .update(userSettings)
          .set(data as any)
          .where(eq(userSettings.userId, userId))
          .returning();

        this.logger.info('Settings updated', { userId });
        return updated;
      } else {
        // Create new settings
        const [created] = await this.db
          .insert(userSettings)
          .values({
            userId,
            ...data
          } as any)
          .returning();

        this.logger.info('Settings created', { userId });
        return created;
      }
    } catch (error) {
      this.logger.error('SettingsRepository.upsert failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Update notification preferences
   */
  async updateNotifications(
    userId: number,
    notifications: Partial<{
      enableEmailNotifications: boolean;
      enableTelegramNotifications: boolean;
    }>
  ): Promise<UserSettings> {
    try {
      return await this.upsert(userId, notifications);
    } catch (error) {
      this.logger.error('SettingsRepository.updateNotifications failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Update currency preference
   */
  async updateCurrency(userId: number, currency: 'USD' | 'RUB' | 'IDR'): Promise<UserSettings> {
    try {
      return await this.upsert(userId, { preferredCurrency: currency });
    } catch (error) {
      this.logger.error('SettingsRepository.updateCurrency failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Update tier preference
   */
  async updateTier(userId: number, tier: 'basic' | 'advanced'): Promise<UserSettings> {
    try {
      return await this.upsert(userId, { tier });
    } catch (error) {
      this.logger.error('SettingsRepository.updateTier failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Get or create default settings
   * Ensures user always has settings
   */
  async getOrCreateDefault(userId: number): Promise<UserSettings> {
    try {
      let settings = await this.findByUser(userId);

      if (!settings) {
        // Create with defaults
        settings = await this.upsert(userId, {
          preferredCurrency: 'USD',
          tier: 'basic',
          enableEmailNotifications: true,
          enableTelegramNotifications: false,
          hideIncomeFromPartner: false,
          showOnlyExpensesToPartner: false
        });
      }

      return settings;
    } catch (error) {
      this.logger.error('SettingsRepository.getOrCreateDefault failed', error as Error, { userId });
      throw error;
    }
  }
}
