/**
 * LEGACY Storage Module
 * 
 * ⚠️ DEPRECATED - Most functionality has been migrated to Repository Pattern
 * 
 * This file contains ONLY legacy methods that haven't been migrated yet:
 * - Password reset tokens (no schema table yet)
 * - Budget forecasts (no repository)
 * - Savings plans (no repository)
 * - Future purchases (no repository)
 * - Achievements/Challenges (no repository)
 * - Purchase notifications (no repository)
 * - Subscriptions (no repository)
 * 
 * ✅ MIGRATED TO REPOSITORIES (use repositories instead):
 * - Users → UserRepository
 * - Transactions → TransactionRepository
 * - Goals → GoalRepository
 * - Wallets → WalletRepository
 * - Categories → CategoryRepository
 * - Settings → SettingsRepository
 * - Couples → CoupleRepository
 * - API Keys → ApiKeyRepository
 * - Recurring → RecurringRepository
 * - Statements → StatementRepository
 * 
 * TODO: Migrate remaining functionality and deprecate this file completely
 */

import { db } from './db.js';
import { eq, and, or, desc, sql, gte, lte } from 'drizzle-orm';
import { logger } from './logger.js';
import {
  passwordResetTokens,
  budgetForecasts,
  savingsPlans,
  futurePurchases,
  budgetLimits,
  purchaseNotifications,
  achievements,
  challenges,
  activityStreaks,
  subscriptions,
  type PasswordResetToken,
  type InsertPasswordResetToken,
  type BudgetForecast,
  type InsertBudgetForecast,
  type UpdateBudgetForecast,
  type SavingsPlan,
  type InsertSavingsPlan,
  type UpdateSavingsPlan,
  type FuturePurchase,
  type InsertFuturePurchase,
  type UpdateFuturePurchase,
  type BudgetLimit,
  type InsertBudgetLimit,
  type UpdateBudgetLimit,
  type PurchaseNotification,
  type InsertPurchaseNotification,
  type Achievement,
  type InsertAchievement,
  type Challenge,
  type InsertChallenge,
  type ActivityStreak,
  type InsertActivityStreak,
  type Subscription,
  type InsertSubscription,
} from '@shared/schema';

/**
 * Legacy Storage Class
 * ⚠️ Use repositories for new code!
 */
export class LegacyStorage {
  
  // ============================================================
  // PASSWORD RESET TOKENS
  // TODO: Create PasswordResetRepository when schema is stable
  // ============================================================

  async createPasswordResetToken(tokenData: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [token] = await db
      .insert(passwordResetTokens)
      .values(tokenData)
      .returning();
    
    logger.info('Password reset token created', { userId: tokenData.userId });
    return token;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.token, token),
          eq(passwordResetTokens.used, false)
        )
      );
    
    return resetToken || undefined;
  }

  async markTokenAsUsed(token: string, usedIp?: string): Promise<void> {
    await db
      .update(passwordResetTokens)
      .set({
        used: true,
        usedAt: new Date(),
        usedIp: usedIp || null,
      })
      .where(eq(passwordResetTokens.token, token));
    
    logger.info('Password reset token marked as used');
  }

  // ============================================================
  // BUDGET FORECASTS
  // TODO: Create BudgetForecastRepository
  // ============================================================

  async getBudgetForecasts(userId: number): Promise<BudgetForecast[]> {
    return await db
      .select()
      .from(budgetForecasts)
      .where(eq(budgetForecasts.userId, userId))
      .orderBy(desc(budgetForecasts.createdAt));
  }

  async getBudgetForecast(id: number): Promise<BudgetForecast | undefined> {
    const [forecast] = await db
      .select()
      .from(budgetForecasts)
      .where(eq(budgetForecasts.id, id));
    
    return forecast || undefined;
  }

  async createBudgetForecast(forecastData: InsertBudgetForecast): Promise<BudgetForecast> {
    const [forecast] = await db
      .insert(budgetForecasts)
      .values(forecastData)
      .returning();
    
    logger.info('Budget forecast created', { forecastId: forecast.id });
    return forecast;
  }

  async updateBudgetForecast(id: number, forecastData: UpdateBudgetForecast): Promise<BudgetForecast> {
    const [forecast] = await db
      .update(budgetForecasts)
      .set({
        ...forecastData,
        updatedAt: new Date(),
      })
      .where(eq(budgetForecasts.id, id))
      .returning();
    
    return forecast;
  }

  async deleteBudgetForecast(id: number): Promise<void> {
    await db.delete(budgetForecasts).where(eq(budgetForecasts.id, id));
    logger.info('Budget forecast deleted', { forecastId: id });
  }

  // ============================================================
  // SAVINGS PLANS
  // TODO: Create SavingsPlanRepository
  // ============================================================

  async getSavingsPlans(userId: number): Promise<SavingsPlan[]> {
    return await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.userId, userId))
      .orderBy(desc(savingsPlans.createdAt));
  }

  async getSavingsPlan(id: number): Promise<SavingsPlan | undefined> {
    const [plan] = await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.id, id));
    
    return plan || undefined;
  }

  async createSavingsPlan(planData: InsertSavingsPlan): Promise<SavingsPlan> {
    const [plan] = await db
      .insert(savingsPlans)
      .values(planData)
      .returning();
    
    logger.info('Savings plan created', { planId: plan.id });
    return plan;
  }

  async updateSavingsPlan(id: number, planData: UpdateSavingsPlan): Promise<SavingsPlan> {
    const [plan] = await db
      .update(savingsPlans)
      .set({
        ...planData,
        updatedAt: new Date(),
      })
      .where(eq(savingsPlans.id, id))
      .returning();
    
    return plan;
  }

  async deleteSavingsPlan(id: number): Promise<void> {
    await db.delete(savingsPlans).where(eq(savingsPlans.id, id));
    logger.info('Savings plan deleted', { planId: id });
  }

  // ============================================================
  // FUTURE PURCHASES
  // TODO: Create FuturePurchaseRepository
  // ============================================================

  async getFuturePurchases(userId: number): Promise<FuturePurchase[]> {
    return await db
      .select()
      .from(futurePurchases)
      .where(eq(futurePurchases.userId, userId))
      .orderBy(desc(futurePurchases.createdAt));
  }

  async getFuturePurchase(id: number): Promise<FuturePurchase | undefined> {
    const [purchase] = await db
      .select()
      .from(futurePurchases)
      .where(eq(futurePurchases.id, id));
    
    return purchase || undefined;
  }

  async createFuturePurchase(purchaseData: InsertFuturePurchase): Promise<FuturePurchase> {
    const [purchase] = await db
      .insert(futurePurchases)
      .values(purchaseData)
      .returning();
    
    logger.info('Future purchase created', { purchaseId: purchase.id });
    return purchase;
  }

  async updateFuturePurchase(id: number, purchaseData: UpdateFuturePurchase): Promise<FuturePurchase> {
    const [purchase] = await db
      .update(futurePurchases)
      .set({
        ...purchaseData,
        updatedAt: new Date(),
      })
      .where(eq(futurePurchases.id, id))
      .returning();
    
    return purchase;
  }

  async deleteFuturePurchase(id: number): Promise<void> {
    await db.delete(futurePurchases).where(eq(futurePurchases.id, id));
    logger.info('Future purchase deleted', { purchaseId: id });
  }

  // ============================================================
  // BUDGET LIMITS
  // TODO: Create BudgetLimitRepository
  // ============================================================

  async getBudgetLimits(userId: number): Promise<BudgetLimit[]> {
    return await db
      .select()
      .from(budgetLimits)
      .where(eq(budgetLimits.userId, userId));
  }

  async createBudgetLimit(limitData: InsertBudgetLimit): Promise<BudgetLimit> {
    const [limit] = await db
      .insert(budgetLimits)
      .values(limitData)
      .returning();
    
    return limit;
  }

  async updateBudgetLimit(id: number, limitData: UpdateBudgetLimit): Promise<BudgetLimit> {
    const [limit] = await db
      .update(budgetLimits)
      .set(limitData)
      .where(eq(budgetLimits.id, id))
      .returning();
    
    return limit;
  }

  async deleteBudgetLimit(id: number): Promise<void> {
    await db.delete(budgetLimits).where(eq(budgetLimits.id, id));
  }

  // ============================================================
  // PURCHASE NOTIFICATIONS
  // TODO: Create NotificationRepository
  // ============================================================

  async getPurchaseNotifications(userId: number): Promise<PurchaseNotification[]> {
    return await db
      .select()
      .from(purchaseNotifications)
      .where(eq(purchaseNotifications.userId, userId))
      .orderBy(desc(purchaseNotifications.createdAt));
  }

  async createPurchaseNotification(notificationData: InsertPurchaseNotification): Promise<PurchaseNotification> {
    const [notification] = await db
      .insert(purchaseNotifications)
      .values(notificationData)
      .returning();
    
    return notification;
  }

  // ============================================================
  // ACHIEVEMENTS
  // TODO: Create AchievementRepository
  // ============================================================

  async getAchievements(userId: number): Promise<Achievement[]> {
    return await db
      .select()
      .from(achievements)
      .where(eq(achievements.userId, userId));
  }

  async createAchievement(achievementData: InsertAchievement): Promise<Achievement> {
    const [achievement] = await db
      .insert(achievements)
      .values(achievementData)
      .returning();
    
    return achievement;
  }

  // ============================================================
  // CHALLENGES
  // TODO: Create ChallengeRepository
  // ============================================================

  async getChallenges(userId: number): Promise<Challenge[]> {
    return await db
      .select()
      .from(challenges)
      .where(eq(challenges.userId, userId));
  }

  async createChallenge(challengeData: InsertChallenge): Promise<Challenge> {
    const [challenge] = await db
      .insert(challenges)
      .values(challengeData)
      .returning();
    
    return challenge;
  }

  // ============================================================
  // ACTIVITY STREAKS
  // TODO: Create ActivityRepository
  // ============================================================

  async getActivityStreaks(userId: number): Promise<ActivityStreak[]> {
    return await db
      .select()
      .from(activityStreaks)
      .where(eq(activityStreaks.userId, userId));
  }

  async createActivityStreak(streakData: InsertActivityStreak): Promise<ActivityStreak> {
    const [streak] = await db
      .insert(activityStreaks)
      .values(streakData)
      .returning();
    
    return streak;
  }

  // ============================================================
  // SUBSCRIPTIONS
  // TODO: Create SubscriptionRepository
  // ============================================================

  async getSubscriptions(userId: number): Promise<Subscription[]> {
    return await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId));
  }

  async createSubscription(subscriptionData: InsertSubscription): Promise<Subscription> {
    const [subscription] = await db
      .insert(subscriptions)
      .values(subscriptionData)
      .returning();
    
    return subscription;
  }
}

// Export singleton instance
export const legacyStorage = new LegacyStorage();

// ⚠️ For backwards compatibility - to be removed
export const storage = legacyStorage;
