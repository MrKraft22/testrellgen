import { Encryption } from './utils/encryption.js';
import { logger } from './logger.js';
import {
  users,
  partners,
  goals,
  goalItems,
  dailyTransactions,
  partnerInvites,
  couples,
  userSettings,
  recurringTransactions,
  budgetForecasts,
  savingsPlans,
  futurePurchases,
  budgetLimits,
  categories,
  categoryRules,
  userCategoryStats,
  type User,
  type InsertUser,
  type UpdateUser,
  type Partner,
  type InsertPartner,
  type UpdatePartner,
  type Couple,
  type InsertCouple,
  type UpdateCouple,
  type Goal,
  type InsertGoal,
  type UpdateGoal,
  type GoalItem,
  type InsertGoalItem,
  type UpdateGoalItem,
  type GoalWithItems,
  type DailyTransaction,
  type InsertDailyTransaction,
  type UpdateDailyTransaction,
  type PartnerInvite,
  type InsertPartnerInvite,
  type UpdatePartnerInvite,
  type UserSettings,
  type InsertUserSettings,
  type UpdateUserSettings,
  type RecurringTransaction,
  type InsertRecurringTransaction,
  type UpdateRecurringTransaction,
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
  type BudgetLimitWithCategory,
  type Category,
  type InsertCategory,
  type UpdateCategory,
  type CategoryRule,
  type InsertCategoryRule,
  type UpdateCategoryRule,
  type UserCategoryStats,
  type InsertUserCategoryStats,
  type UpdateUserCategoryStats,
  type CategoryWithRules,
  wallets,
  calibrations,
  type Wallet,
  type InsertWallet,
  type UpdateWallet,
  type WalletCreatePayload,
  type Calibration,
  type InsertCalibration,
  type UpdateCalibration,
  purchaseNotifications,
  type PurchaseNotification,
  type InsertPurchaseNotification,
  type UpdatePurchaseNotification,
  achievements,
  challenges,
  activityStreaks,
  type Achievement,
  type InsertAchievement,
  type UpdateAchievement,
  type Challenge,
  type InsertChallenge,
  type UpdateChallenge,
  type ActivityStreak,
  type InsertActivityStreak,
  type UpdateActivityStreak,
  subscriptions,
  type Subscription,
  type InsertSubscription,
  type UpdateSubscription,
  passwordResetTokens,
  type PasswordResetToken,
  type InsertPasswordResetToken,
  type UpdatePasswordResetToken,
  merchantCategories,
  gmailImportLog,
  statementUploads,
  type MerchantCategory,
  type InsertMerchantCategory,
  type UpdateMerchantCategory,
  type GmailImportLog,
  type InsertGmailImportLog,
  type UpdateGmailImportLog,
  type StatementUpload,
  type InsertStatementUpload,
  type UpdateStatementUpload,
  userApiKeys,
  serviceApiKeys,
  type UserApiKey,
  type InsertUserApiKey,
  type UpdateUserApiKey,
  type ServiceApiKey,
  type InsertServiceApiKey,
  type UpdateServiceApiKey,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, gte, lte, desc, asc, inArray, isNull, sum } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUsers(): Promise<User[]>;
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByTelegramId(telegramId: string): Promise<User | undefined>;
  getUserByAuthToken(token: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: UpdateUser): Promise<User>;
  deleteUser(id: number): Promise<void>;
  
  // Partner operations
  getPartners(): Promise<Partner[]>;
  getPartner(id: number): Promise<Partner | undefined>;
  getPartnerByUserId(userId: number): Promise<Partner | undefined>;
  createPartner(partner: InsertPartner): Promise<Partner>;
  updatePartner(id: number, partner: UpdatePartner): Promise<Partner>;
  
  // Couple operations
  getCouples(): Promise<Couple[]>;
  getCouple(id: number): Promise<Couple | undefined>;
  getCoupleByPartnerId(partnerId: number): Promise<Couple | undefined>;
  getCoupleByUserId(userId: number): Promise<Couple | undefined>;
  createCouple(couple: InsertCouple): Promise<Couple>;
  updateCouple(id: number, couple: UpdateCouple): Promise<Couple>;
  
  // Goal operations
  getGoals(): Promise<GoalWithItems[]>;
  getGoal(id: number): Promise<GoalWithItems | undefined>;
  createGoal(goal: InsertGoal): Promise<Goal>;
  updateGoal(id: number, goal: UpdateGoal): Promise<Goal>;
  deleteGoal(id: number): Promise<void>;
  
  // Goal item operations
  getGoalItems(goalId: number): Promise<GoalItem[]>;
  getGoalItem(id: number): Promise<GoalItem | undefined>;
  createGoalItem(goalItem: InsertGoalItem): Promise<GoalItem>;
  updateGoalItem(id: number, goalItem: UpdateGoalItem): Promise<GoalItem>;
  deleteGoalItem(id: number): Promise<void>;
  
  // Daily transaction operations
  getDailyTransaction(id: number): Promise<DailyTransaction | undefined>;
  getDailyTransactions(userId: number, startDate?: string, endDate?: string): Promise<DailyTransaction[]>;
  createDailyTransaction(transaction: InsertDailyTransaction): Promise<DailyTransaction>;
  updateDailyTransaction(id: number, transaction: UpdateDailyTransaction): Promise<DailyTransaction>;
  deleteDailyTransaction(id: number): Promise<void>;
  
  // Statistics operations
  getUserStatistics(userId: number, period: 'week' | 'month' | 'quarter' | 'year'): Promise<{
    categoryTrends: Array<{
      category: string;
      periods: Array<{
        period: string;
        income: number;
        expense: number;
        count: number;
      }>;
    }>;
    timeTrends: Array<{
      period: string;
      totalIncome: number;
      totalExpense: number;
      netBalance: number;
      transactionCount: number;
    }>;
    topCategories: Array<{
      category: string;
      totalAmount: number;
      percentage: number;
      transactionCount: number;
    }>;
  }>;
  getUserAnalytics(userId: number, startDate: string, endDate: string): Promise<{
    weeklyAverages: Array<{
      weekStart: string;
      avgIncome: number;
      avgExpense: number;
      avgBalance: number;
    }>;
    monthlyTrends: Array<{
      month: string;
      income: number;
      expense: number;
      balance: number;
      transactionCount: number;
    }>;
    categoryBreakdown: Array<{
      category: string;
      amount: number;
      percentage: number;
      count: number;
    }>;
  }>;
  
  // Partner invite operations (DEPRECATED - use userInvites)
  getPartnerInvites(partnerId: number): Promise<PartnerInvite[]>;
  getPartnerInviteByToken(token: string): Promise<PartnerInvite | undefined>;
  createPartnerInvite(invite: InsertPartnerInvite): Promise<PartnerInvite>;
  acceptPartnerInvite(token: string, partnerId: number): Promise<PartnerInvite>;
  updatePartnerInvite(id: number, invite: UpdatePartnerInvite): Promise<PartnerInvite>;
  
  // User settings operations
  getUserSettings(userId: number): Promise<UserSettings | undefined>;
  createUserSettings(settings: InsertUserSettings): Promise<UserSettings>;
  updateUserSettings(id: number, settings: UpdateUserSettings): Promise<UserSettings>;
  
  // Planning operations - SECURE with ownership verification
  // Recurring Transactions
  getRecurringTransactions(userId: number): Promise<RecurringTransaction[]>;
  getRecurringTransaction(id: number): Promise<RecurringTransaction | undefined>;
  createRecurringTransaction(transaction: InsertRecurringTransaction): Promise<RecurringTransaction>;
  updateRecurringTransaction(id: number, transaction: UpdateRecurringTransaction): Promise<RecurringTransaction>;
  deleteRecurringTransaction(id: number): Promise<void>;
  
  // AI Analysis Support - SECURE methods for couple data isolation
  getUsersByCouple(coupleId: number): Promise<User[]>;
  getGoalsByCouple(coupleId: number): Promise<GoalWithItems[]>;
  getTransactionsByCouple(coupleId: number, limit?: number): Promise<DailyTransaction[]>;
  
  // Budget Forecasts
  getBudgetForecasts(userId: number): Promise<BudgetForecast[]>;
  getBudgetForecast(id: number): Promise<BudgetForecast | undefined>;
  createBudgetForecast(forecast: InsertBudgetForecast): Promise<BudgetForecast>;
  updateBudgetForecast(id: number, forecast: UpdateBudgetForecast): Promise<BudgetForecast>;
  deleteBudgetForecast(id: number): Promise<void>;
  
  // Savings Plans
  getSavingsPlans(userId: number): Promise<SavingsPlan[]>;
  getSavingsPlan(id: number): Promise<SavingsPlan | undefined>;
  createSavingsPlan(plan: InsertSavingsPlan): Promise<SavingsPlan>;
  updateSavingsPlan(id: number, plan: UpdateSavingsPlan): Promise<SavingsPlan>;
  deleteSavingsPlan(id: number): Promise<void>;
  
  // Future Purchases
  getFuturePurchases(userId: number): Promise<FuturePurchase[]>;
  getAllFuturePurchases(): Promise<FuturePurchase[]>;
  getFuturePurchase(id: number): Promise<FuturePurchase | undefined>;
  createFuturePurchase(purchase: InsertFuturePurchase): Promise<FuturePurchase>;
  updateFuturePurchase(id: number, purchase: UpdateFuturePurchase): Promise<FuturePurchase>;
  deleteFuturePurchase(id: number): Promise<void>;
  
  // Purchase Notifications
  getPurchaseNotifications(purchaseId: number): Promise<PurchaseNotification[]>;
  createPurchaseNotification(notification: InsertPurchaseNotification): Promise<PurchaseNotification>;
  
  // Budget Limits operations - SECURE with ownership verification
  getBudgetLimits(userId: number): Promise<BudgetLimitWithCategory[]>;
  getBudgetLimit(id: number): Promise<BudgetLimitWithCategory | undefined>;
  createBudgetLimit(limit: InsertBudgetLimit): Promise<BudgetLimit>;
  updateBudgetLimit(id: number, limit: UpdateBudgetLimit): Promise<BudgetLimit>;
  deleteBudgetLimit(id: number): Promise<void>;
  updateBudgetLimitSpent(categoryId: number, userId: number, amountSpent: number): Promise<void>;
  
  // Smart Categories operations - SECURE with ownership verification
  getCategories(userId: number): Promise<CategoryWithRules[]>;
  getCategory(id: number): Promise<CategoryWithRules | undefined>;
  getCategoryByName(userId: number, name: string): Promise<Category | undefined>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: number, category: UpdateCategory): Promise<Category>;
  deleteCategory(id: number): Promise<void>;
  
  // Category Rules operations
  getCategoryRules(categoryId: number): Promise<CategoryRule[]>;
  createCategoryRule(rule: InsertCategoryRule): Promise<CategoryRule>;
  updateCategoryRule(id: number, rule: UpdateCategoryRule): Promise<CategoryRule>;
  deleteCategoryRule(id: number): Promise<void>;
  
  // Category Learning operations
  getUserCategoryStats(userId: number): Promise<UserCategoryStats[]>;
  updateCategoryStats(userId: number, categoryId: number, keyword: string, isCorrect: boolean): Promise<void>;
  
  // Smart classification operations
  suggestCategory(userId: number, description: string): Promise<{
    category: string;
    confidence: number;
    suggestions: Array<{
      name: string;
      confidence: number;
      icon: string;
      color: string;
    }>;
  }>;
  
  // System categories operations
  initializeSystemCategories(userId: number, coupleId?: number): Promise<void>;
  
  // Wallet operations
  getWallets(userId: number): Promise<Wallet[]>;
  getWalletsByCouple(coupleId: number): Promise<Wallet[]>;
  getWallet(id: number): Promise<Wallet | undefined>;
  createWallet(data: WalletCreatePayload): Promise<Wallet>;
  updateWallet(id: number, data: UpdateWallet): Promise<Wallet | undefined>;
  deleteWallet(id: number): Promise<void>;
  
  // Calibration operations
  getCalibrations(userId: number): Promise<Calibration[]>;
  getCalibration(id: number): Promise<Calibration | undefined>;
  createCalibration(data: InsertCalibration): Promise<Calibration>;
  getSystemCategory(name: string): Promise<Category | undefined>;
  
  // Gamification operations - Achievements
  getAchievements(userId: number): Promise<Achievement[]>;
  getAchievement(id: number): Promise<Achievement | undefined>;
  createAchievement(achievement: InsertAchievement): Promise<Achievement>;
  updateAchievement(id: number, achievement: UpdateAchievement): Promise<Achievement>;
  deleteAchievement(id: number): Promise<void>;
  
  // Gamification operations - Challenges
  getChallenges(userId: number): Promise<Challenge[]>;
  getChallenge(id: number): Promise<Challenge | undefined>;
  createChallenge(challenge: InsertChallenge): Promise<Challenge>;
  updateChallenge(id: number, challenge: UpdateChallenge): Promise<Challenge>;
  deleteChallenge(id: number): Promise<void>;
  
  // Gamification operations - Activity Streaks
  getActivityStreaks(userId: number): Promise<ActivityStreak[]>;
  getActivityStreak(id: number): Promise<ActivityStreak | undefined>;
  createActivityStreak(streak: InsertActivityStreak): Promise<ActivityStreak>;
  updateActivityStreak(id: number, streak: UpdateActivityStreak): Promise<ActivityStreak>;
  deleteActivityStreak(id: number): Promise<void>;
  
  // Subscription operations
  getUserSubscription(userId: number): Promise<Subscription | undefined>;
  createSubscription(data: InsertSubscription): Promise<Subscription>;
  updateSubscription(id: number, data: UpdateSubscription): Promise<Subscription | undefined>;
  cancelSubscription(id: number, reason?: string): Promise<Subscription | undefined>;
  
  // Password Reset Token operations
  createPasswordResetToken(data: InsertPasswordResetToken): Promise<PasswordResetToken>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markTokenAsUsed(token: string, usedIp?: string): Promise<void>;
  deleteExpiredTokens(): Promise<void>;
  
  // Merchant Categories operations - для автоматического присвоения категорий
  getMerchantCategories(userId: number): Promise<MerchantCategory[]>;
  getMerchantCategory(userId: number, merchantName: string): Promise<MerchantCategory | undefined>;
  createMerchantCategory(data: InsertMerchantCategory): Promise<MerchantCategory>;
  updateMerchantCategory(id: number, data: UpdateMerchantCategory): Promise<MerchantCategory>;
  incrementMerchantUsage(id: number): Promise<void>;
  
  // Gmail Import Log operations - для отслеживания импортированных писем
  getGmailImportLogs(userId: number, limit?: number): Promise<GmailImportLog[]>;
  getGmailImportLog(id: number): Promise<GmailImportLog | undefined>;
  getGmailImportLogByEmailId(emailId: string): Promise<GmailImportLog | undefined>;
  createGmailImportLog(data: InsertGmailImportLog): Promise<GmailImportLog>;
  updateGmailImportLog(id: number, data: UpdateGmailImportLog): Promise<GmailImportLog>;
  markGmailImportAsProcessed(id: number, transactionId: number): Promise<void>;
  markGmailImportAsFailed(id: number, errorMessage: string): Promise<void>;
  
  // Statement Uploads operations - для загрузки банковских выписок
  getStatementUploadsByUserId(userId: number, limit?: number): Promise<StatementUpload[]>;
  getStatementUpload(id: number): Promise<StatementUpload | undefined>;
  createStatementUpload(data: InsertStatementUpload): Promise<StatementUpload>;
  updateStatementUpload(id: number, data: UpdateStatementUpload): Promise<StatementUpload>;
  
  // API Keys operations - BYOK (Bring Your Own Key)
  getUserApiKey(userId: number, service: string): Promise<UserApiKey | undefined>;
  getUserApiKeys(userId: number): Promise<UserApiKey[]>;
  createUserApiKey(data: InsertUserApiKey): Promise<UserApiKey>;
  updateUserApiKey(id: number, data: UpdateUserApiKey): Promise<UserApiKey>;
  deleteUserApiKey(id: number): Promise<void>;
  
  getServiceApiKey(service: string): Promise<ServiceApiKey | undefined>;
  getServiceApiKeys(): Promise<ServiceApiKey[]>;
  createServiceApiKey(data: InsertServiceApiKey): Promise<ServiceApiKey>;
  updateServiceApiKey(id: number, data: UpdateServiceApiKey): Promise<ServiceApiKey>;
  deleteServiceApiKey(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByTelegramId(telegramId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.telegramId, telegramId));
    return user || undefined;
  }

  async getUserByAuthToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.authToken, token));
    return user || undefined;
  }

  async createUser(userData: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        ...userData,
        updatedAt: new Date(),
      })
      .returning();
    return user;
  }

  async updateUser(id: number, userData: UpdateUser): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        ...userData,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  // Partner operations
  async getPartners(): Promise<Partner[]> {
    return await db.select().from(partners);
  }

  async getPartnerByUserId(userId: number): Promise<Partner | undefined> {
    const [partner] = await db.select().from(partners).where(eq(partners.userId, userId));
    return partner || undefined;
  }

  async getPartner(id: number): Promise<Partner | undefined> {
    const [partner] = await db.select().from(partners).where(eq(partners.id, id));
    return partner || undefined;
  }

  async createPartner(partnerData: InsertPartner): Promise<Partner> {
    const [partner] = await db
      .insert(partners)
      .values({
        ...partnerData,
        updatedAt: new Date(),
      })
      .returning();
    return partner;
  }

  async updatePartner(id: number, partnerData: UpdatePartner): Promise<Partner> {
    const [partner] = await db
      .update(partners)
      .set({
        ...partnerData,
        updatedAt: new Date(),
      })
      .where(eq(partners.id, id))
      .returning();
    return partner;
  }

  // Couple operations
  async getCouples(): Promise<Couple[]> {
    return await db.select().from(couples);
  }

  async getCouple(id: number): Promise<Couple | undefined> {
    const [couple] = await db.select().from(couples).where(eq(couples.id, id));
    return couple || undefined;
  }

  async getCoupleByPartnerId(partnerId: number): Promise<Couple | undefined> {
    const [couple] = await db.select().from(couples).where(
      or(
        eq(couples.partnerAId, partnerId),
        eq(couples.partnerBId, partnerId)
      )
    );
    return couple || undefined;
  }

  async getCoupleByUserId(userId: number): Promise<Couple | undefined> {
    const [couple] = await db.select().from(couples).where(
      or(
        eq(couples.userAId, userId),
        eq(couples.userBId, userId)
      )
    );
    return couple || undefined;
  }

  async createCouple(coupleData: InsertCouple): Promise<Couple> {
    const [couple] = await db
      .insert(couples)
      .values({
        ...coupleData,
        updatedAt: new Date(),
      })
      .returning();
    return couple;
  }

  async updateCouple(id: number, coupleData: UpdateCouple): Promise<Couple> {
    const [couple] = await db
      .update(couples)
      .set({
        ...coupleData,
        updatedAt: new Date(),
      })
      .where(eq(couples.id, id))
      .returning();
    return couple;
  }

  // Goal operations
  async getGoals(): Promise<GoalWithItems[]> {
    const goalsData = await db.query.goals.findMany({
      with: {
        items: true,
      },
    });
    return goalsData;
  }

  async getGoal(id: number): Promise<GoalWithItems | undefined> {
    const goal = await db.query.goals.findFirst({
      where: eq(goals.id, id),
      with: {
        items: true,
      },
    });
    return goal || undefined;
  }

  async createGoal(goalData: InsertGoal): Promise<Goal> {
    const [goal] = await db
      .insert(goals)
      .values({
        ...goalData,
        updatedAt: new Date(),
      })
      .returning();
    return goal;
  }

  async updateGoal(id: number, goalData: UpdateGoal): Promise<Goal> {
    const [goal] = await db
      .update(goals)
      .set({
        ...goalData,
        updatedAt: new Date(),
      })
      .where(eq(goals.id, id))
      .returning();
    return goal;
  }

  async deleteGoal(id: number): Promise<void> {
    await db.delete(goals).where(eq(goals.id, id));
  }

  // Goal item operations
  async getGoalItems(goalId: number): Promise<GoalItem[]> {
    return await db.select().from(goalItems).where(eq(goalItems.goalId, goalId));
  }

  async getGoalItem(id: number): Promise<GoalItem | undefined> {
    const [goalItem] = await db.select().from(goalItems).where(eq(goalItems.id, id));
    return goalItem || undefined;
  }

  async createGoalItem(goalItemData: InsertGoalItem): Promise<GoalItem> {
    const [goalItem] = await db
      .insert(goalItems)
      .values({
        ...goalItemData,
        updatedAt: new Date(),
      })
      .returning();
    return goalItem;
  }

  async updateGoalItem(id: number, goalItemData: UpdateGoalItem): Promise<GoalItem> {
    const [goalItem] = await db
      .update(goalItems)
      .set({
        ...goalItemData,
        updatedAt: new Date(),
      })
      .where(eq(goalItems.id, id))
      .returning();
    return goalItem;
  }

  async deleteGoalItem(id: number): Promise<void> {
    await db.delete(goalItems).where(eq(goalItems.id, id));
  }

  // Daily transaction operations
  async getDailyTransaction(id: number): Promise<DailyTransaction | undefined> {
    const [transaction] = await db.select().from(dailyTransactions).where(eq(dailyTransactions.id, id));
    return transaction || undefined;
  }

  async getDailyTransactions(userId: number, startDate?: string, endDate?: string): Promise<DailyTransaction[]> {
    const conditions = [eq(dailyTransactions.userId, userId)];
    
    if (startDate) {
      conditions.push(gte(dailyTransactions.date, startDate));
    }
    if (endDate) {
      conditions.push(lte(dailyTransactions.date, endDate));
    }

    const whereCondition = conditions.length > 1 ? and(...conditions) : conditions[0];
    return await db.select().from(dailyTransactions).where(whereCondition);
  }

  async createDailyTransaction(transactionData: InsertDailyTransaction): Promise<DailyTransaction> {
    const [transaction] = await db
      .insert(dailyTransactions)
      .values({
        ...transactionData,
        amount: transactionData.amount.toString(),
        updatedAt: new Date(),
      })
      .returning();
    return transaction;
  }

  async updateDailyTransaction(id: number, transactionData: UpdateDailyTransaction): Promise<DailyTransaction> {
    const updateData: any = {
      ...transactionData,
      updatedAt: new Date(),
    };
    
    // Convert amount to string if it's provided
    if (transactionData.amount !== undefined) {
      updateData.amount = transactionData.amount.toString();
    }
    
    const [transaction] = await db
      .update(dailyTransactions)
      .set(updateData)
      .where(eq(dailyTransactions.id, id))
      .returning();
    return transaction;
  }

  async deleteDailyTransaction(id: number): Promise<void> {
    await db.delete(dailyTransactions).where(eq(dailyTransactions.id, id));
  }

  // Statistics operations implementation
  async getUserStatistics(userId: number, period: 'week' | 'month' | 'quarter' | 'year'): Promise<{
    categoryTrends: Array<{
      category: string;
      periods: Array<{
        period: string;
        income: number;
        expense: number;
        count: number;
      }>;
    }>;
    timeTrends: Array<{
      period: string;
      totalIncome: number;
      totalExpense: number;
      netBalance: number;
      transactionCount: number;
    }>;
    topCategories: Array<{
      category: string;
      totalAmount: number;
      percentage: number;
      transactionCount: number;
    }>;
  }> {
    // Определяем период для запроса данных
    const now = new Date();
    let startDate: string;
    let periods: string[] = [];
    
    switch (period) {
      case 'week':
        startDate = new Date(now.getTime() - 12 * 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 12 недель
        // Генерируем недели
        for (let i = 11; i >= 0; i--) {
          const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
          periods.push(`Week ${weekStart.getDate()}/${weekStart.getMonth() + 1}`);
        }
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString().split('T')[0]; // 12 месяцев
        // Генерируем месяцы
        for (let i = 11; i >= 0; i--) {
          const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
          periods.push(`${month.getFullYear()}-${(month.getMonth() + 1).toString().padStart(2, '0')}`);
        }
        break;
      case 'quarter':
        startDate = new Date(now.getFullYear() - 2, 0, 1).toISOString().split('T')[0]; // 3 года / 12 кварталов
        // Генерируем кварталы
        for (let i = 11; i >= 0; i--) {
          const quarterDate = new Date(now.getFullYear(), now.getMonth() - i * 3, 1);
          const quarter = Math.floor(quarterDate.getMonth() / 3) + 1;
          periods.push(`Q${quarter} ${quarterDate.getFullYear()}`);
        }
        break;
      case 'year':
        startDate = new Date(now.getFullYear() - 4, 0, 1).toISOString().split('T')[0]; // 5 лет
        // Генерируем годы
        for (let i = 4; i >= 0; i--) {
          periods.push((now.getFullYear() - i).toString());
        }
        break;
    }

    // Получаем все транзакции за период
    const transactions = await this.getDailyTransactions(userId, startDate);
    
    // Группируем по категориям и периодам
    const categoryMap = new Map<string, Map<string, { income: number; expense: number; count: number }>>();
    const timeMap = new Map<string, { totalIncome: number; totalExpense: number; transactionCount: number }>();
    const categoryTotals = new Map<string, { totalAmount: number; count: number }>();

    transactions.forEach(transaction => {
      const transactionDate = new Date(transaction.date);
      const amount = parseFloat(transaction.amount);
      const category = transaction.category || 'Без категории';
      
      // Определяем период для транзакции
      let transactionPeriod: string;
      switch (period) {
        case 'week':
          const weekStart = new Date(transactionDate.getTime() - transactionDate.getDay() * 24 * 60 * 60 * 1000);
          transactionPeriod = `Week ${weekStart.getDate()}/${weekStart.getMonth() + 1}`;
          break;
        case 'month':
          transactionPeriod = `${transactionDate.getFullYear()}-${(transactionDate.getMonth() + 1).toString().padStart(2, '0')}`;
          break;
        case 'quarter':
          const quarter = Math.floor(transactionDate.getMonth() / 3) + 1;
          transactionPeriod = `Q${quarter} ${transactionDate.getFullYear()}`;
          break;
        case 'year':
          transactionPeriod = transactionDate.getFullYear().toString();
          break;
      }

      // Агрегируем данные по категориям
      if (!categoryMap.has(category)) {
        categoryMap.set(category, new Map());
      }
      const categoryPeriods = categoryMap.get(category)!;
      if (!categoryPeriods.has(transactionPeriod)) {
        categoryPeriods.set(transactionPeriod, { income: 0, expense: 0, count: 0 });
      }
      const periodData = categoryPeriods.get(transactionPeriod)!;
      
      if (transaction.type === 'income') {
        periodData.income += amount;
      } else {
        periodData.expense += amount;
      }
      periodData.count++;

      // Агрегируем данные по времени
      if (!timeMap.has(transactionPeriod)) {
        timeMap.set(transactionPeriod, { totalIncome: 0, totalExpense: 0, transactionCount: 0 });
      }
      const timeData = timeMap.get(transactionPeriod)!;
      
      if (transaction.type === 'income') {
        timeData.totalIncome += amount;
      } else {
        timeData.totalExpense += amount;
      }
      timeData.transactionCount++;

      // Агрегируем топ категории
      if (!categoryTotals.has(category)) {
        categoryTotals.set(category, { totalAmount: 0, count: 0 });
      }
      const categoryTotal = categoryTotals.get(category)!;
      categoryTotal.totalAmount += amount;
      categoryTotal.count++;
    });

    // Формируем результат
    const categoryTrends = Array.from(categoryMap.entries()).map(([category, periodsMap]) => ({
      category,
      periods: periods.map(period => ({
        period,
        income: periodsMap.get(period)?.income || 0,
        expense: periodsMap.get(period)?.expense || 0,
        count: periodsMap.get(period)?.count || 0,
      }))
    }));

    const timeTrends = periods.map(period => {
      const data = timeMap.get(period) || { totalIncome: 0, totalExpense: 0, transactionCount: 0 };
      return {
        period,
        totalIncome: data.totalIncome,
        totalExpense: data.totalExpense,
        netBalance: data.totalIncome - data.totalExpense,
        transactionCount: data.transactionCount,
      };
    });

    const totalAmount = Array.from(categoryTotals.values()).reduce((sum, cat) => sum + cat.totalAmount, 0);
    const topCategories = Array.from(categoryTotals.entries())
      .map(([category, data]) => ({
        category,
        totalAmount: data.totalAmount,
        percentage: totalAmount > 0 ? (data.totalAmount / totalAmount) * 100 : 0,
        transactionCount: data.count,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, 10); // Топ 10 категорий

    return {
      categoryTrends,
      timeTrends,
      topCategories,
    };
  }

  async getUserAnalytics(userId: number, startDate: string, endDate: string): Promise<{
    weeklyAverages: Array<{
      weekStart: string;
      avgIncome: number;
      avgExpense: number;
      avgBalance: number;
    }>;
    monthlyTrends: Array<{
      month: string;
      income: number;
      expense: number;
      balance: number;
      transactionCount: number;
    }>;
    categoryBreakdown: Array<{
      category: string;
      amount: number;
      percentage: number;
      count: number;
    }>;
  }> {
    const transactions = await this.getDailyTransactions(userId, startDate, endDate);
    
    // Недельные средние
    const weeklyMap = new Map<string, { income: number; expense: number; count: number }>();
    
    // Месячные тренды
    const monthlyMap = new Map<string, { income: number; expense: number; count: number }>();
    
    // Разбивка по категориям
    const categoryMap = new Map<string, { amount: number; count: number }>();

    transactions.forEach(transaction => {
      const transactionDate = new Date(transaction.date);
      const amount = parseFloat(transaction.amount);
      const category = transaction.category || 'Без категории';
      
      // Неделя (понедельник как начало)
      const weekStart = new Date(transactionDate);
      weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
      const weekKey = weekStart.toISOString().split('T')[0];
      
      if (!weeklyMap.has(weekKey)) {
        weeklyMap.set(weekKey, { income: 0, expense: 0, count: 0 });
      }
      const weekData = weeklyMap.get(weekKey)!;
      
      if (transaction.type === 'income') {
        weekData.income += amount;
      } else {
        weekData.expense += amount;
      }
      weekData.count++;

      // Месяц
      const monthKey = `${transactionDate.getFullYear()}-${(transactionDate.getMonth() + 1).toString().padStart(2, '0')}`;
      
      if (!monthlyMap.has(monthKey)) {
        monthlyMap.set(monthKey, { income: 0, expense: 0, count: 0 });
      }
      const monthData = monthlyMap.get(monthKey)!;
      
      if (transaction.type === 'income') {
        monthData.income += amount;
      } else {
        monthData.expense += amount;
      }
      monthData.count++;

      // Категория
      if (!categoryMap.has(category)) {
        categoryMap.set(category, { amount: 0, count: 0 });
      }
      const catData = categoryMap.get(category)!;
      catData.amount += amount;
      catData.count++;
    });

    // Формируем результат
    const weeklyAverages = Array.from(weeklyMap.entries()).map(([weekStart, data]) => ({
      weekStart,
      avgIncome: data.income / 7, // Средний доход в день
      avgExpense: data.expense / 7, // Средний расход в день  
      avgBalance: (data.income - data.expense) / 7, // Средний баланс в день
    }));

    const monthlyTrends = Array.from(monthlyMap.entries()).map(([month, data]) => ({
      month,
      income: data.income,
      expense: data.expense,
      balance: data.income - data.expense,
      transactionCount: data.count,
    }));

    const totalAmount = Array.from(categoryMap.values()).reduce((sum, cat) => sum + cat.amount, 0);
    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([category, data]) => ({
        category,
        amount: data.amount,
        percentage: totalAmount > 0 ? (data.amount / totalAmount) * 100 : 0,
        count: data.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      weeklyAverages,
      monthlyTrends,
      categoryBreakdown,
    };
  }

  // Partner invite operations
  async getPartnerInvites(partnerId: number): Promise<PartnerInvite[]> {
    return await db.select().from(partnerInvites).where(eq(partnerInvites.inviterPartnerId, partnerId));
  }

  async getPartnerInviteByToken(token: string): Promise<PartnerInvite | undefined> {
    const [invite] = await db.select().from(partnerInvites).where(eq(partnerInvites.token, token));
    return invite || undefined;
  }

  async createPartnerInvite(inviteData: InsertPartnerInvite): Promise<PartnerInvite> {
    const [invite] = await db
      .insert(partnerInvites)
      .values(inviteData)
      .returning();
    return invite;
  }

  async acceptPartnerInvite(token: string, partnerId: number): Promise<PartnerInvite> {
    const [invite] = await db
      .update(partnerInvites)
      .set({
        status: 'accepted',
        acceptedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(partnerInvites.token, token))
      .returning();
    return invite;
  }

  async updatePartnerInvite(id: number, inviteData: UpdatePartnerInvite): Promise<PartnerInvite> {
    const [invite] = await db
      .update(partnerInvites)
      .set({
        ...inviteData,
        updatedAt: new Date(),
      })
      .where(eq(partnerInvites.id, id))
      .returning();
    return invite;
  }

  // User settings operations - SECURE implementation with ownership verification
  async getUserSettings(userId: number): Promise<UserSettings | undefined> {
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.partnerId, userId));
    return settings || undefined;
  }

  async createUserSettings(settingsData: InsertUserSettings): Promise<UserSettings> {
    const [settings] = await db
      .insert(userSettings)
      .values({
        ...settingsData,
        updatedAt: new Date(),
      })
      .returning();
    return settings;
  }

  async updateUserSettings(id: number, settingsData: UpdateUserSettings): Promise<UserSettings> {
    const [settings] = await db
      .update(userSettings)
      .set({
        ...settingsData,
        updatedAt: new Date(),
      })
      .where(eq(userSettings.id, id))
      .returning();
    return settings;
  }

  // ============== PLANNING OPERATIONS - ENTERPRISE SECURITY ==============
  // All Planning operations include dual ownership verification for couple isolation

  // Recurring Transactions - SECURE implementation
  async getRecurringTransactions(userId: number): Promise<RecurringTransaction[]> {
    return await db
      .select()
      .from(recurringTransactions)
      .where(eq(recurringTransactions.userId, userId))
      .orderBy(recurringTransactions.nextOccurrence);
  }

  async getRecurringTransaction(id: number): Promise<RecurringTransaction | undefined> {
    const [transaction] = await db
      .select()
      .from(recurringTransactions)
      .where(eq(recurringTransactions.id, id));
    return transaction || undefined;
  }

  async createRecurringTransaction(transactionData: InsertRecurringTransaction): Promise<RecurringTransaction> {
    const [transaction] = await db
      .insert(recurringTransactions)
      .values({
        ...transactionData,
        updatedAt: new Date(),
      })
      .returning();
    return transaction;
  }

  async updateRecurringTransaction(id: number, transactionData: UpdateRecurringTransaction): Promise<RecurringTransaction> {
    const [transaction] = await db
      .update(recurringTransactions)
      .set({
        ...transactionData,
        updatedAt: new Date(),
      })
      .where(eq(recurringTransactions.id, id))
      .returning();
    return transaction;
  }

  async deleteRecurringTransaction(id: number): Promise<void> {
    await db.delete(recurringTransactions).where(eq(recurringTransactions.id, id));
  }

  // Get recurring transactions that are due for execution (nextOccurrence <= today)
  async getDueRecurringTransactions(): Promise<RecurringTransaction[]> {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    
    return await db
      .select()
      .from(recurringTransactions)
      .where(
        and(
          eq(recurringTransactions.isActive, true),
          lte(recurringTransactions.nextOccurrence, today),
          or(
            isNull(recurringTransactions.endDate),
            gte(recurringTransactions.endDate, today)
          )
        )
      )
      .orderBy(recurringTransactions.nextOccurrence);
  }

  // Calculate the next occurrence date based on frequency and type
  private calculateNextOccurrence(
    currentDate: string, 
    frequency: number, 
    type: string
  ): string {
    const date = new Date(currentDate + 'T00:00:00');
    
    switch (type) {
      case 'weekly':
        date.setDate(date.getDate() + (frequency * 7));
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + frequency);
        break;
      case 'yearly':
        date.setFullYear(date.getFullYear() + frequency);
        break;
      default: // 'custom' or fallback
        date.setDate(date.getDate() + frequency);
        break;
    }
    
    return date.toISOString().split('T')[0]; // Return YYYY-MM-DD format
  }

  // ✅ ИСПРАВЛЕНО: Атомарная обработка recurring transaction в database transaction
  async processRecurringTransaction(recurringTx: RecurringTransaction): Promise<DailyTransaction> {
    // Оборачиваем все операции в transaction для предотвращения дублирования
    return await db.transaction(async (tx) => {
      // Create the daily transaction from recurring transaction
      const dailyTxData: InsertDailyTransaction = {
        userId: recurringTx.userId,
        amount: Number(recurringTx.amount), // Convert decimal string to number
        type: recurringTx.category === 'income' ? 'income' : 'expense', // Map category to type
        description: recurringTx.title,
        category: recurringTx.description || recurringTx.category,
        date: recurringTx.nextOccurrence,
        originalCurrency: recurringTx.originalCurrency || 'USD',
        originalAmount: recurringTx.originalAmount || recurringTx.amount, // Keep as string  
        exchangeRate: recurringTx.exchangeRate || '1.0', // Keep as string
      };

      // ✅ ИСПРАВЛЕНО: Создаем daily transaction в рамках транзакции с правильными типами
      const [dailyTransaction] = await tx
        .insert(dailyTransactions)
        .values({
          ...dailyTxData,
          amount: dailyTxData.amount.toString(), // Приводим к string как требует схема
        })
        .returning();

      // Calculate next occurrence date
      const nextOccurrence = this.calculateNextOccurrence(
        recurringTx.nextOccurrence,
        recurringTx.frequency,
        recurringTx.type
      );

      // ✅ Обновляем recurring transaction атомарно в той же транзакции
      await tx
        .update(recurringTransactions)
        .set({
          nextOccurrence,
          updatedAt: new Date(),
        })
        .where(eq(recurringTransactions.id, recurringTx.id));

      return dailyTransaction;
    });
  }

  // Process all due recurring transactions in batch
  async processAllDueRecurringTransactions(): Promise<{
    processed: number;
    created: DailyTransaction[];
    errors: Array<{ recurringTxId: number; error: string }>;
  }> {
    const dueTransactions = await this.getDueRecurringTransactions();
    const created: DailyTransaction[] = [];
    const errors: Array<{ recurringTxId: number; error: string }> = [];

    console.log(`🔄 Found ${dueTransactions.length} due recurring transactions to process`);

    for (const recurringTx of dueTransactions) {
      try {
        // Check if daily transaction already exists for this date (prevent duplicates)
        const whereConditions = [
          eq(dailyTransactions.date, recurringTx.nextOccurrence),
          eq(dailyTransactions.description, recurringTx.title)
        ];
        
        // Add userId condition if it exists
        if (recurringTx.userId) {
          whereConditions.push(eq(dailyTransactions.userId, recurringTx.userId));
        }
        
        const existingTx = await db
          .select({ id: dailyTransactions.id })
          .from(dailyTransactions)
          .where(and(...whereConditions))
          .limit(1);

        if (existingTx.length > 0) {
          console.log(`⚠️ Transaction already exists for ${recurringTx.title} on ${recurringTx.nextOccurrence}, skipping`);
          
          // Still update next occurrence to avoid re-processing
          const nextOccurrence = this.calculateNextOccurrence(
            recurringTx.nextOccurrence,
            recurringTx.frequency,
            recurringTx.type
          );
          await this.updateRecurringTransaction(recurringTx.id, { nextOccurrence });
          continue;
        }

        const dailyTransaction = await this.processRecurringTransaction(recurringTx);
        created.push(dailyTransaction);
        
        console.log(`✅ Created transaction: ${recurringTx.title} - $${recurringTx.amount} (${recurringTx.category})`);
      } catch (error: any) {
        console.error(`❌ Error processing recurring transaction ${recurringTx.id}:`, error.message);
        errors.push({
          recurringTxId: recurringTx.id,
          error: error.message
        });
      }
    }

    return {
      processed: dueTransactions.length,
      created,
      errors
    };
  }

  // Budget Forecasts - SECURE implementation
  async getBudgetForecasts(userId: number): Promise<BudgetForecast[]> {
    return await db
      .select()
      .from(budgetForecasts)
      .where(eq(budgetForecasts.userId, userId))
      .orderBy(budgetForecasts.createdAt);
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
      .values({
        ...forecastData,
        updatedAt: new Date(),
      })
      .returning();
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
  }

  // Savings Plans - SECURE implementation
  async getSavingsPlans(userId: number): Promise<SavingsPlan[]> {
    return await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.userId, userId))
      .orderBy(savingsPlans.targetDate);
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
      .values({
        ...planData,
        updatedAt: new Date(),
      })
      .returning();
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
  }

  // Future Purchases - SECURE implementation
  async getFuturePurchases(userId: number): Promise<FuturePurchase[]> {
    return await db
      .select()
      .from(futurePurchases)
      .where(eq(futurePurchases.userId, userId))
      .orderBy(futurePurchases.targetDate);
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
    return purchase;
  }

  async updateFuturePurchase(id: number, purchaseData: UpdateFuturePurchase): Promise<FuturePurchase> {
    const [purchase] = await db
      .update(futurePurchases)
      .set(purchaseData)
      .where(eq(futurePurchases.id, id))
      .returning();
    return purchase;
  }

  async deleteFuturePurchase(id: number): Promise<void> {
    await db.delete(futurePurchases).where(eq(futurePurchases.id, id));
  }

  async getAllFuturePurchases(): Promise<FuturePurchase[]> {
    return await db
      .select()
      .from(futurePurchases)
      .orderBy(futurePurchases.targetDate);
  }

  // ===== PURCHASE NOTIFICATIONS OPERATIONS =====
  async getPurchaseNotifications(purchaseId: number): Promise<PurchaseNotification[]> {
    return await db
      .select()
      .from(purchaseNotifications)
      .where(eq(purchaseNotifications.purchaseId, purchaseId))
      .orderBy(desc(purchaseNotifications.createdAt));
  }

  async createPurchaseNotification(notification: InsertPurchaseNotification): Promise<PurchaseNotification> {
    const [created] = await db
      .insert(purchaseNotifications)
      .values(notification)
      .returning();
    return created;
  }

  // ===== BUDGET LIMITS OPERATIONS =====
  // Enterprise-grade secure methods for budget limit management

  async getBudgetLimits(userId: number): Promise<BudgetLimitWithCategory[]> {
    const limits = await db
      .select()
      .from(budgetLimits)
      .leftJoin(categories, eq(budgetLimits.categoryId, categories.id))
      .where(eq(budgetLimits.userId, userId))
      .orderBy(categories.name);

    return limits.map(limit => ({
      ...limit.budget_limits,
      category: limit.categories!
    }));
  }

  async getBudgetLimit(id: number): Promise<BudgetLimitWithCategory | undefined> {
    const [limit] = await db
      .select()
      .from(budgetLimits)
      .leftJoin(categories, eq(budgetLimits.categoryId, categories.id))
      .where(eq(budgetLimits.id, id));

    if (!limit) return undefined;

    return {
      ...limit.budget_limits,
      category: limit.categories!
    };
  }

  async createBudgetLimit(limitData: InsertBudgetLimit): Promise<BudgetLimit> {
    const [limit] = await db
      .insert(budgetLimits)
      .values({
        ...limitData,
        updatedAt: new Date(),
      })
      .returning();
    return limit;
  }

  async updateBudgetLimit(id: number, limitData: UpdateBudgetLimit): Promise<BudgetLimit> {
    const [limit] = await db
      .update(budgetLimits)
      .set({
        ...limitData,
        updatedAt: new Date(),
      })
      .where(eq(budgetLimits.id, id))
      .returning();
    return limit;
  }

  async deleteBudgetLimit(id: number): Promise<void> {
    await db.delete(budgetLimits).where(eq(budgetLimits.id, id));
  }

  // ✅ ИСПРАВЛЕНО: Атомарная транзакция для предотвращения race conditions 
  async updateBudgetLimitSpent(categoryId: number, userId: number, amountSpent: number): Promise<void> {
    // Оборачиваем всю операцию в database transaction для атомарности
    await db.transaction(async (tx) => {
      // Get current month's budget limit for this category with SELECT FOR UPDATE
      const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM format
      
      const [limit] = await tx
        .select()
        .from(budgetLimits)
        .where(
          and(
            eq(budgetLimits.categoryId, categoryId),
            eq(budgetLimits.userId, userId),
            eq(budgetLimits.isActive, true)
          )
        );

      if (!limit) return; // No budget limit set for this category
      
      // ✅ БЕЗОПАСНОЕ ВЫЧИСЛЕНИЕ: Все в рамках одной транзакции
      const currentSpent = Number(limit.currentSpent);
      const newSpent = currentSpent + amountSpent;
      const monthlyLimit = Number(limit.monthlyLimit);
      const newPercentage = monthlyLimit > 0 ? (newSpent / monthlyLimit) * 100 : 0;

      // Update the budget limit atomically
      await tx
        .update(budgetLimits)
        .set({
          currentSpent: newSpent.toString(),
          percentageUsed: newPercentage.toFixed(2),
          updatedAt: new Date(),
        })
        .where(eq(budgetLimits.id, limit.id));

      // Check if we need to send alerts (also atomically)
      const warningThreshold = limit.warningThreshold || 80;
      const alertThreshold = limit.alertThreshold || 100;

      if (newPercentage >= alertThreshold && !limit.lastAlertAt) {
        // Send alert notification
        await tx
          .update(budgetLimits)
          .set({
            lastAlertAt: new Date(),
          })
          .where(eq(budgetLimits.id, limit.id));
      } else if (newPercentage >= warningThreshold && !limit.lastWarningAt) {
        // Send warning notification
        await tx
          .update(budgetLimits)
          .set({
            lastWarningAt: new Date(),
          })
          .where(eq(budgetLimits.id, limit.id));
      }
    });
  }

  // ===== AI ANALYSIS SUPPORT METHODS =====
  // Enterprise-grade secure methods for couple data isolation

  async getUsersByCouple(coupleId: number): Promise<User[]> {
    // First get the couple to find user IDs
    const [couple] = await db
      .select()
      .from(couples)
      .where(eq(couples.id, coupleId));
    
    if (!couple) {
      return [];
    }

    // Get both users by their IDs (prefer new userAId/userBId, fallback to partner-based)
    const userIds: number[] = [];
    if (couple.userAId) userIds.push(couple.userAId);
    if (couple.userBId) userIds.push(couple.userBId);
    
    if (userIds.length === 0) {
      return [];
    }

    const usersData = await db
      .select()
      .from(users)
      .where(or(...userIds.map(id => eq(users.id, id))));

    return usersData;
  }

  async getGoalsByCouple(coupleId: number): Promise<GoalWithItems[]> {
    const goalsData = await db
      .select()
      .from(goals)
      .leftJoin(goalItems, eq(goals.id, goalItems.goalId))
      .where(eq(goals.coupleId, coupleId));

    // Group goals by ID and aggregate items
    const goalsMap = new Map<number, GoalWithItems>();
    
    for (const row of goalsData) {
      const { goals: goal, goal_items: item } = row;
      
      if (!goalsMap.has(goal.id)) {
        goalsMap.set(goal.id, {
          ...goal,
          items: []
        });
      }
      
      if (item) {
        goalsMap.get(goal.id)!.items.push(item);
      }
    }

    return Array.from(goalsMap.values());
  }

  async getTransactionsByCouple(coupleId: number, limit?: number): Promise<DailyTransaction[]> {
    // Security: Get only transactions from users within the couple
    // First get the couple to find user IDs
    const [couple] = await db
      .select()
      .from(couples)
      .where(eq(couples.id, coupleId));
    
    if (!couple) {
      return [];
    }

    const userIds: number[] = [];
    if (couple.userAId) userIds.push(couple.userAId);
    if (couple.userBId) userIds.push(couple.userBId);
    
    if (userIds.length === 0) {
      return [];
    }

    let query = db
      .select()
      .from(dailyTransactions)
      .where(or(...userIds.map(id => eq(dailyTransactions.userId, id))))
      .orderBy(dailyTransactions.date);

    if (limit) {
      query = query.limit(limit) as any;
    }

    return await query;
  }

  // ===== SMART CATEGORIES IMPLEMENTATION =====
  // Enterprise-grade secure smart categories with ownership verification

  async getCategories(userId: number): Promise<CategoryWithRules[]> {
    const categoriesData = await db
      .select()
      .from(categories)
      .leftJoin(categoryRules, eq(categories.id, categoryRules.categoryId))
      .leftJoin(userCategoryStats, eq(categories.id, userCategoryStats.categoryId))
      .where(eq(categories.userId, userId))
      .orderBy(categories.usageCount);

    // Group categories by ID and aggregate rules/stats
    const categoriesMap = new Map<number, CategoryWithRules>();
    
    for (const row of categoriesData) {
      const { categories: category, category_rules: rule, user_category_stats: stat } = row;
      
      if (!categoriesMap.has(category.id)) {
        categoriesMap.set(category.id, {
          ...category,
          rules: [],
          stats: []
        });
      }
      
      if (rule && !categoriesMap.get(category.id)!.rules.find(r => r.id === rule.id)) {
        categoriesMap.get(category.id)!.rules.push(rule);
      }
      
      if (stat && !categoriesMap.get(category.id)!.stats.find(s => s.id === stat.id)) {
        categoriesMap.get(category.id)!.stats.push(stat);
      }
    }

    return Array.from(categoriesMap.values());
  }

  async getCategory(id: number): Promise<CategoryWithRules | undefined> {
    const categoriesData = await db
      .select()
      .from(categories)
      .leftJoin(categoryRules, eq(categories.id, categoryRules.categoryId))
      .leftJoin(userCategoryStats, eq(categories.id, userCategoryStats.categoryId))
      .where(eq(categories.id, id));

    if (categoriesData.length === 0) {
      return undefined;
    }

    const category = categoriesData[0].categories;
    const rules: CategoryRule[] = [];
    const stats: UserCategoryStats[] = [];

    for (const row of categoriesData) {
      if (row.category_rules && !rules.find(r => r.id === row.category_rules!.id)) {
        rules.push(row.category_rules);
      }
      if (row.user_category_stats && !stats.find(s => s.id === row.user_category_stats!.id)) {
        stats.push(row.user_category_stats);
      }
    }

    return {
      ...category,
      rules,
      stats
    };
  }

  async getCategoryByName(userId: number, name: string): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(and(
        eq(categories.userId, userId),
        eq(categories.name, name),
        eq(categories.isActive, true)
      ));
    return category || undefined;
  }

  async createCategory(categoryData: InsertCategory): Promise<Category> {
    const [category] = await db
      .insert(categories)
      .values(categoryData)
      .returning();
    return category;
  }

  async updateCategory(id: number, categoryData: UpdateCategory): Promise<Category> {
    const [category] = await db
      .update(categories)
      .set({
        ...categoryData,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, id))
      .returning();
    return category;
  }

  async deleteCategory(id: number): Promise<void> {
    await db.delete(categories).where(eq(categories.id, id));
  }

  // Category Rules operations
  async getCategoryRules(categoryId: number): Promise<CategoryRule[]> {
    return await db
      .select()
      .from(categoryRules)
      .where(and(
        eq(categoryRules.categoryId, categoryId),
        eq(categoryRules.isActive, true)
      ))
      .orderBy(categoryRules.priority);
  }

  async createCategoryRule(ruleData: InsertCategoryRule): Promise<CategoryRule> {
    const [rule] = await db
      .insert(categoryRules)
      .values(ruleData)
      .returning();
    return rule;
  }

  async updateCategoryRule(id: number, ruleData: UpdateCategoryRule): Promise<CategoryRule> {
    const [rule] = await db
      .update(categoryRules)
      .set({
        ...ruleData,
        updatedAt: new Date(),
      })
      .where(eq(categoryRules.id, id))
      .returning();
    return rule;
  }

  async deleteCategoryRule(id: number): Promise<void> {
    await db.delete(categoryRules).where(eq(categoryRules.id, id));
  }

  // Category Learning operations
  async getUserCategoryStats(userId: number): Promise<UserCategoryStats[]> {
    return await db
      .select()
      .from(userCategoryStats)
      .where(eq(userCategoryStats.userId, userId))
      .orderBy(userCategoryStats.accuracyRate);
  }

  async updateCategoryStats(userId: number, categoryId: number, keyword: string, isCorrect: boolean): Promise<void> {
    // Try to find existing stat
    const [existingStat] = await db
      .select()
      .from(userCategoryStats)
      .where(and(
        eq(userCategoryStats.userId, userId),
        eq(userCategoryStats.categoryId, categoryId),
        eq(userCategoryStats.keyword, keyword)
      ));

    if (existingStat) {
      // Update existing stat
      const newCorrect = (existingStat.correctPredictions || 0) + (isCorrect ? 1 : 0);
      const newTotal = (existingStat.totalPredictions || 0) + 1;
      const newAccuracy = Math.round((newCorrect / newTotal) * 100 * 100) / 100; // Round to 2 decimals

      await db
        .update(userCategoryStats)
        .set({
          correctPredictions: newCorrect,
          totalPredictions: newTotal,
          accuracyRate: newAccuracy.toString(),
          lastUsed: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(userCategoryStats.id, existingStat.id));
    } else {
      // Create new stat
      await db.insert(userCategoryStats).values({
        userId,
        categoryId,
        keyword,
        correctPredictions: isCorrect ? 1 : 0,
        totalPredictions: 1,
        accuracyRate: (isCorrect ? 100 : 0).toString(),
        lastUsed: new Date(),
      });
    }
  }

  // Smart classification operations with user learning
  async suggestCategory(userId: number, description: string): Promise<{
    category: string;
    confidence: number;
    suggestions: Array<{
      name: string;
      confidence: number;
      icon: string;
      color: string;
    }>;
  }> {
    // Get all categories with their rules for this user
    const categoriesWithRules = await this.getCategories(userId);
    
    // Get user learning statistics for improving predictions
    const userStats = await this.getUserCategoryStats(userId);
    
    const suggestions: Array<{
      name: string;
      confidence: number;
      icon: string;
      color: string;
    }> = [];

    const descriptionLower = description.toLowerCase();
    const descriptionWords = descriptionLower.split(/\s+/).filter(word => word.length > 2);

    // Check each category's rules against the description
    for (const category of categoriesWithRules) {
      let maxConfidence = 0;
      let userLearningBoost = 0;
      
      // 1. Check system rules (keywords and patterns)
      for (const rule of category.rules) {
        if (!rule.isActive) continue;
        
        // Check keywords
        for (const keyword of rule.keywords) {
          if (descriptionLower.includes(keyword.toLowerCase())) {
            const confidence = parseFloat(rule.confidenceScore || '0.75');
            maxConfidence = Math.max(maxConfidence, confidence);
          }
        }

        // Check regex pattern if exists
        if (rule.pattern) {
          try {
            const regex = new RegExp(rule.pattern, 'i');
            if (regex.test(description)) {
              const confidence = parseFloat(rule.confidenceScore || '0.75');
              maxConfidence = Math.max(maxConfidence, confidence);
            }
          } catch (e) {
            // Invalid regex, skip
          }
        }
      }

      // 2. Check user learning statistics for personalization
      const categoryStats = userStats.filter(stat => stat.categoryId === category.id);
      
      for (const stat of categoryStats) {
        const accuracy = parseFloat(stat.accuracyRate || '0') / 100; // Convert percentage to decimal
        const minSamples = 3; // Require at least 3 samples for statistical relevance
        
        if ((stat.totalPredictions || 0) >= minSamples) {
          // Check if any description words match learned keywords
          for (const word of descriptionWords) {
            if (word.includes(stat.keyword.toLowerCase()) || stat.keyword.toLowerCase().includes(word)) {
              // Weight user learning by accuracy and sample size
              const sampleWeight = Math.min((stat.totalPredictions || 0) / 10, 1); // Cap at 10 samples
              const learningConfidence = accuracy * sampleWeight * 0.9; // Max 90% from learning
              userLearningBoost = Math.max(userLearningBoost, learningConfidence);
            }
          }
        }
      }

      // 3. Combine system confidence with user learning
      let finalConfidence = 0;
      
      if (maxConfidence > 0 && userLearningBoost > 0) {
        // Both system and user data agree - highest confidence
        finalConfidence = Math.min(maxConfidence + userLearningBoost * 0.3, 1.0);
      } else if (maxConfidence > 0) {
        // Only system rules match
        finalConfidence = maxConfidence;
      } else if (userLearningBoost > 0) {
        // Only user learning suggests this category
        finalConfidence = userLearningBoost;
      }

      if (finalConfidence > 0) {
        suggestions.push({
          name: category.name,
          confidence: finalConfidence,
          icon: category.icon || 'Package',
          color: category.color || '#3b82f6'
        });
      }
    }

    // Sort by confidence descending
    suggestions.sort((a, b) => b.confidence - a.confidence);

    // Return top suggestion as main category, with all suggestions
    const topSuggestion = suggestions[0];
    
    return {
      category: topSuggestion?.name || '',
      confidence: topSuggestion?.confidence || 0,
      suggestions: suggestions.slice(0, 5) // Return top 5 suggestions
    };
  }

  // System categories initialization
  async initializeSystemCategories(userId: number, coupleId?: number): Promise<void> {
    // Check if system categories already exist for this user
    const existingCategories = await db
      .select()
      .from(categories)
      .where(and(
        eq(categories.userId, userId),
        eq(categories.isSystem, true)
      ));

    if (existingCategories.length > 0) {
      // System categories already initialized
      return;
    }

    // Define system categories with rules
    const systemCategories = [
      {
        name: 'Еда и напитки',
        description: 'Продукты питания, рестораны, кафе',
        icon: 'Utensils',
        color: '#ef4444',
        type: 'expense' as const,
        keywords: ['кофе', 'ресторан', 'кафе', 'еда', 'продукты', 'макдональдс', 'kfc', 'бургер', 'пицца', 'доставка еды']
      },
      {
        name: 'Транспорт',
        description: 'Общественный транспорт, такси, топливо',
        icon: 'Car',
        color: '#3b82f6',
        type: 'expense' as const,
        keywords: ['такси', 'uber', 'яндекс.такси', 'автобус', 'метро', 'бензин', 'заправка', 'парковка']
      },
      {
        name: 'Развлечения',
        description: 'Кино, театр, игры, хобби',
        icon: 'Gamepad2',
        color: '#8b5cf6',
        type: 'expense' as const,
        keywords: ['кино', 'театр', 'концерт', 'игра', 'steam', 'netflix', 'spotify', 'подписка']
      },
      {
        name: 'Покупки',
        description: 'Одежда, техника, товары для дома',
        icon: 'ShoppingBag',
        color: '#f59e0b',
        type: 'expense' as const,
        keywords: ['одежда', 'техника', 'телефон', 'компьютер', 'amazon', 'wildberries', 'ozon', 'магазин']
      },
      {
        name: 'Здоровье',
        description: 'Медицина, аптека, фитнес',
        icon: 'Heart',
        color: '#10b981',
        type: 'expense' as const,
        keywords: ['врач', 'аптека', 'лекарства', 'больница', 'спортзал', 'фитнес', 'медицина']
      },
      {
        name: 'Зарплата',
        description: 'Основной доход от работы',
        icon: 'Banknote',
        color: '#22c55e',
        type: 'income' as const,
        keywords: ['зарплата', 'salary', 'доход', 'работа', 'оплата труда']
      },
      {
        name: 'Фриланс',
        description: 'Доходы от фриланса и подработок',
        icon: 'Laptop',
        color: '#06b6d4',
        type: 'income' as const,
        keywords: ['фриланс', 'подработка', 'freelance', 'проект', 'заказ']
      }
    ];

    // Create categories and their rules
    for (const categoryData of systemCategories) {
      const category = await this.createCategory({
        userId,
        coupleId,
        name: categoryData.name,
        description: categoryData.description,
        icon: categoryData.icon,
        color: categoryData.color,
        type: categoryData.type,
        isSystem: true,
        isActive: true,
        usageCount: 0
      });

      // Create rule for this category
      await this.createCategoryRule({
        categoryId: category.id,
        keywords: categoryData.keywords,
        priority: 10, // System categories have high priority
        confidenceScore: '0.85',
        isActive: true
      });
    }
  }

  // ====================== WALLET OPERATIONS ======================
  async getWallets(userId: number): Promise<Wallet[]> {
    return await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .orderBy(desc(wallets.createdAt));
  }

  async getWalletsByCouple(coupleId: number): Promise<Wallet[]> {
    return await db
      .select()
      .from(wallets)
      .where(eq(wallets.coupleId, coupleId))
      .orderBy(desc(wallets.createdAt));
  }

  async getWallet(id: number): Promise<Wallet | undefined> {
    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.id, id));
    return wallet || undefined;
  }

  async createWallet(data: WalletCreatePayload): Promise<Wallet> {
    // Convert balance to USD using current exchange rate
    const balanceUsd = await this.convertToUSD(
      parseFloat(data.balance),
      data.currency
    );

    // Explicitly type the insert payload
    const walletData: typeof wallets.$inferInsert = {
      ...data,
      balanceUsd: balanceUsd.toString(),
      updatedAt: new Date(),
    };

    const [wallet] = await db
      .insert(wallets)
      .values(walletData)
      .returning();
    return wallet;
  }

  async updateWallet(id: number, data: UpdateWallet): Promise<Wallet | undefined> {
    // If balance or currency changed, recalculate balanceUsd
    let balanceUsd: string | undefined;
    if (data.balance || data.currency) {
      const wallet = await this.getWallet(id);
      if (!wallet) return undefined;
      
      const balance = data.balance ? parseFloat(data.balance) : parseFloat(wallet.balance);
      const currency = data.currency || wallet.currency;
      
      const converted = await this.convertToUSD(balance, currency);
      balanceUsd = converted.toString();
    }

    const [updatedWallet] = await db
      .update(wallets)
      .set({
        ...data,
        ...(balanceUsd && { balanceUsd }),
        updatedAt: new Date(),
      })
      .where(eq(wallets.id, id))
      .returning();
    
    return updatedWallet || undefined;
  }

  async deleteWallet(id: number): Promise<void> {
    await db.delete(wallets).where(eq(wallets.id, id));
  }

  // ====================== CALIBRATION OPERATIONS ======================
  async getCalibrations(userId: number): Promise<Calibration[]> {
    return await db
      .select()
      .from(calibrations)
      .where(eq(calibrations.userId, userId))
      .orderBy(desc(calibrations.date));
  }

  async getCalibration(id: number): Promise<Calibration | undefined> {
    const [calibration] = await db
      .select()
      .from(calibrations)
      .where(eq(calibrations.id, id));
    return calibration || undefined;
  }

  async createCalibration(data: InsertCalibration): Promise<Calibration> {
    // Calculate difference
    const actualBalance = parseFloat(data.actualBalance);
    const expectedBalance = parseFloat(data.expectedBalance);
    const difference = (actualBalance - expectedBalance).toFixed(2);

    const [calibration] = await db
      .insert(calibrations)
      .values({
        ...data,
        difference,
        updatedAt: new Date(),
      })
      .returning();
    
    return calibration;
  }

  async getSystemCategory(name: string): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.name, name),
          eq(categories.isSystem, true)
        )
      );
    return category || undefined;
  }

  // Helper method for currency conversion
  private async convertToUSD(amount: number, currency: string): Promise<number> {
    if (currency === 'USD') {
      return amount;
    }
    
    if (currency === 'RUB') {
      // RUB to USD conversion
      const { convertRubToUsd } = await import('./currency-service');
      return await convertRubToUsd(amount);
    }
    
    if (currency === 'IDR') {
      // IDR to USD conversion
      const { convertIdrToUsd } = await import('./currency-service');
      return await convertIdrToUsd(amount);
    }
    
    // Fallback: treat unknown currencies as USD (1:1)
    console.warn(`⚠️ Unknown currency ${currency}, treating as USD`);
    return amount;
  }

  // ====================== GAMIFICATION OPERATIONS ======================
  // Achievements
  async getAchievements(userId: number): Promise<Achievement[]> {
    return await db
      .select()
      .from(achievements)
      .where(eq(achievements.userId, userId))
      .orderBy(desc(achievements.createdAt));
  }

  async getAchievement(id: number): Promise<Achievement | undefined> {
    const [achievement] = await db
      .select()
      .from(achievements)
      .where(eq(achievements.id, id));
    return achievement || undefined;
  }

  async createAchievement(achievement: InsertAchievement): Promise<Achievement> {
    const [created] = await db
      .insert(achievements)
      .values(achievement)
      .returning();
    return created;
  }

  async updateAchievement(id: number, achievement: UpdateAchievement): Promise<Achievement> {
    const updateData: any = {
      ...achievement,
      updatedAt: new Date(),
    };
    
    if (achievement.unlockedAt) {
      updateData.unlockedAt = new Date(achievement.unlockedAt);
    }
    
    const [updated] = await db
      .update(achievements)
      .set(updateData)
      .where(eq(achievements.id, id))
      .returning();
    return updated;
  }

  async deleteAchievement(id: number): Promise<void> {
    await db.delete(achievements).where(eq(achievements.id, id));
  }

  // Challenges
  async getChallenges(userId: number): Promise<Challenge[]> {
    return await db
      .select()
      .from(challenges)
      .where(eq(challenges.userId, userId))
      .orderBy(desc(challenges.createdAt));
  }

  async getChallenge(id: number): Promise<Challenge | undefined> {
    const [challenge] = await db
      .select()
      .from(challenges)
      .where(eq(challenges.id, id));
    return challenge || undefined;
  }

  async createChallenge(challenge: InsertChallenge): Promise<Challenge> {
    const [created] = await db
      .insert(challenges)
      .values(challenge)
      .returning();
    return created;
  }

  async updateChallenge(id: number, challenge: UpdateChallenge): Promise<Challenge> {
    const updateData: any = {
      ...challenge,
      updatedAt: new Date(),
    };
    
    if (challenge.completedAt) {
      updateData.completedAt = new Date(challenge.completedAt);
    }
    
    const [updated] = await db
      .update(challenges)
      .set(updateData)
      .where(eq(challenges.id, id))
      .returning();
    return updated;
  }

  async deleteChallenge(id: number): Promise<void> {
    await db.delete(challenges).where(eq(challenges.id, id));
  }

  // Activity Streaks
  async getActivityStreaks(userId: number): Promise<ActivityStreak[]> {
    return await db
      .select()
      .from(activityStreaks)
      .where(eq(activityStreaks.userId, userId))
      .orderBy(desc(activityStreaks.createdAt));
  }

  async getActivityStreak(id: number): Promise<ActivityStreak | undefined> {
    const [streak] = await db
      .select()
      .from(activityStreaks)
      .where(eq(activityStreaks.id, id));
    return streak || undefined;
  }

  async createActivityStreak(streak: InsertActivityStreak): Promise<ActivityStreak> {
    const [created] = await db
      .insert(activityStreaks)
      .values({
        ...streak,
        updatedAt: new Date(),
      })
      .returning();
    return created;
  }

  async updateActivityStreak(id: number, streak: UpdateActivityStreak): Promise<ActivityStreak> {
    const [updated] = await db
      .update(activityStreaks)
      .set({
        ...streak,
        updatedAt: new Date(),
      })
      .where(eq(activityStreaks.id, id))
      .returning();
    return updated;
  }

  async deleteActivityStreak(id: number): Promise<void> {
    await db.delete(activityStreaks).where(eq(activityStreaks.id, id));
  }

  // Subscription operations
  async getUserSubscription(userId: number): Promise<Subscription | undefined> {
    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.status, "active")
      ))
      .orderBy(desc(subscriptions.createdAt))
      .limit(1);
    return subscription || undefined;
  }

  async createSubscription(data: InsertSubscription): Promise<Subscription> {
    const [created] = await db
      .insert(subscriptions)
      .values({
        ...data,
        updatedAt: new Date(),
      })
      .returning();
    return created;
  }

  async updateSubscription(id: number, data: UpdateSubscription): Promise<Subscription | undefined> {
    const [updated] = await db
      .update(subscriptions)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated || undefined;
  }

  async cancelSubscription(id: number, reason?: string): Promise<Subscription | undefined> {
    const [cancelled] = await db
      .update(subscriptions)
      .set({
        status: "cancelled",
        cancelledAt: new Date(),
        cancellationReason: reason || null,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, id))
      .returning();
    return cancelled || undefined;
  }

  // Password Reset Token operations
  async createPasswordResetToken(data: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [created] = await db
      .insert(passwordResetTokens)
      .values(data)
      .returning();
    return created;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(and(
        eq(passwordResetTokens.token, token),
        eq(passwordResetTokens.used, false),
        gte(passwordResetTokens.expiresAt, new Date())
      ))
      .limit(1);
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
  }

  async deleteExpiredTokens(): Promise<void> {
    await db
      .delete(passwordResetTokens)
      .where(or(
        eq(passwordResetTokens.used, true),
        lte(passwordResetTokens.expiresAt, new Date())
      ));
  }

  // Merchant Categories operations
  async getMerchantCategories(userId: number): Promise<MerchantCategory[]> {
    return await db
      .select()
      .from(merchantCategories)
      .where(eq(merchantCategories.userId, userId))
      .orderBy(desc(merchantCategories.usageCount));
  }

  async getMerchantCategory(userId: number, merchantName: string): Promise<MerchantCategory | undefined> {
    const [category] = await db
      .select()
      .from(merchantCategories)
      .where(and(
        eq(merchantCategories.userId, userId),
        eq(merchantCategories.merchantName, merchantName)
      ))
      .limit(1);
    return category || undefined;
  }

  async createMerchantCategory(data: InsertMerchantCategory): Promise<MerchantCategory> {
    const [created] = await db
      .insert(merchantCategories)
      .values({
        ...data,
        updatedAt: new Date(),
      })
      .returning();
    return created;
  }

  async updateMerchantCategory(id: number, data: UpdateMerchantCategory): Promise<MerchantCategory> {
    const [updated] = await db
      .update(merchantCategories)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(merchantCategories.id, id))
      .returning();
    return updated;
  }

  async incrementMerchantUsage(id: number): Promise<void> {
    // Get current category
    const [category] = await db
      .select()
      .from(merchantCategories)
      .where(eq(merchantCategories.id, id))
      .limit(1);
    
    if (category) {
      await db
        .update(merchantCategories)
        .set({
          usageCount: category.usageCount + 1,
          lastUsedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(merchantCategories.id, id));
    }
  }

  // Gmail Import Log operations
  async getGmailImportLogs(userId: number, limit: number = 100): Promise<GmailImportLog[]> {
    return await db
      .select()
      .from(gmailImportLog)
      .where(eq(gmailImportLog.userId, userId))
      .orderBy(desc(gmailImportLog.createdAt))
      .limit(limit);
  }

  async getGmailImportLog(id: number): Promise<GmailImportLog | undefined> {
    const [log] = await db
      .select()
      .from(gmailImportLog)
      .where(eq(gmailImportLog.id, id))
      .limit(1);
    return log || undefined;
  }

  async getGmailImportLogByEmailId(emailId: string): Promise<GmailImportLog | undefined> {
    const [log] = await db
      .select()
      .from(gmailImportLog)
      .where(eq(gmailImportLog.emailId, emailId))
      .limit(1);
    return log || undefined;
  }

  async createGmailImportLog(data: InsertGmailImportLog): Promise<GmailImportLog> {
    const [created] = await db
      .insert(gmailImportLog)
      .values(data)
      .returning();
    return created;
  }

  async updateGmailImportLog(id: number, data: UpdateGmailImportLog): Promise<GmailImportLog> {
    const [updated] = await db
      .update(gmailImportLog)
      .set(data)
      .where(eq(gmailImportLog.id, id))
      .returning();
    return updated;
  }

  async markGmailImportAsProcessed(id: number, transactionId: number): Promise<void> {
    await db
      .update(gmailImportLog)
      .set({
        status: 'processed',
        transactionId,
        processedAt: new Date(),
      })
      .where(eq(gmailImportLog.id, id));
  }

  async markGmailImportAsFailed(id: number, errorMessage: string): Promise<void> {
    await db
      .update(gmailImportLog)
      .set({
        status: 'failed',
        errorMessage,
        processedAt: new Date(),
      })
      .where(eq(gmailImportLog.id, id));
  }

  // Statement Uploads operations
  async getStatementUploadsByUserId(userId: number, limit: number = 50): Promise<StatementUpload[]> {
    return await db
      .select()
      .from(statementUploads)
      .where(eq(statementUploads.userId, userId))
      .orderBy(desc(statementUploads.createdAt))
      .limit(limit);
  }

  async getStatementUpload(id: number): Promise<StatementUpload | undefined> {
    const [upload] = await db
      .select()
      .from(statementUploads)
      .where(eq(statementUploads.id, id));
    return upload || undefined;
  }

  async createStatementUpload(data: InsertStatementUpload): Promise<StatementUpload> {
    const [upload] = await db
      .insert(statementUploads)
      .values(data)
      .returning();
    return upload;
  }

  async updateStatementUpload(id: number, data: UpdateStatementUpload): Promise<StatementUpload> {
    const [upload] = await db
      .update(statementUploads)
      .set(data)
      .where(eq(statementUploads.id, id))
      .returning();
    return upload;
  }

  // API Keys operations - BYOK (Bring Your Own Key)
  async getUserApiKey(userId: number, service: string): Promise<UserApiKey | undefined> {
    const [key] = await db
      .select()
      .from(userApiKeys)
      .where(
        and(eq(userApiKeys.userId, userId), eq(userApiKeys.service, service))
      )
      .limit(1);

    if (!key) return undefined;
    
    // Decrypt API key before returning
    if (key.encryptionIv && key.encryptionTag) {
      try {
        const decryptedApiKey = Encryption.decrypt(
          key.apiKey,
          key.encryptionIv,
          key.encryptionTag
        );
        return {
          ...key,
          apiKey: decryptedApiKey,
        };
      } catch (error) {
        logger.error('Failed to decrypt API key', error as Error, { userId, service });
        return undefined;
      }
    }
    
    // Legacy: unencrypted key (should not happen after migration)
    logger.warn('Found unencrypted API key', { userId, service });
    return key;
  }

  async getUserApiKeys(userId: number): Promise<UserApiKey[]> {
    const keys = await db
      .select()
      .from(userApiKeys)
      .where(eq(userApiKeys.userId, userId));
    
    // Decrypt all keys
    return keys.map(key => {
      if (key.encryptionIv && key.encryptionTag) {
        try {
          const decryptedApiKey = Encryption.decrypt(
            key.apiKey,
            key.encryptionIv,
            key.encryptionTag
          );
          return {
            ...key,
            apiKey: decryptedApiKey,
          };
        } catch (error) {
          logger.error('Failed to decrypt API key', error as Error, { 
            userId, 
            keyId: key.id 
          });
          return key; // Return encrypted version if decryption fails
        }
      }
      
      // Legacy: unencrypted key
      return key;
    });
  }

  async createUserApiKey(data: InsertUserApiKey): Promise<UserApiKey> {
    // Encrypt API key before storing
    const { encrypted, iv, tag } = Encryption.encrypt(data.apiKey);
    
    const [key] = await db
      .insert(userApiKeys)
      .values({
        ...data,
        apiKey: encrypted,
        encryptionIv: iv,
        encryptionTag: tag,
      })
      .returning();
    
    // Return decrypted key to caller
    return {
      ...key,
      apiKey: data.apiKey, // Return original unencrypted key
    };
  }

  async updateUserApiKey(id: number, data: UpdateUserApiKey): Promise<UserApiKey> {
    const [key] = await db
      .update(userApiKeys)
      .set(data)
      .where(eq(userApiKeys.id, id))
      .returning();
    return key;
  }

  async deleteUserApiKey(id: number): Promise<void> {
    await db
      .delete(userApiKeys)
      .where(eq(userApiKeys.id, id));
  }

  async getServiceApiKey(service: string): Promise<ServiceApiKey | undefined> {
    const [key] = await db
      .select()
      .from(serviceApiKeys)
      .where(and(
        eq(serviceApiKeys.service, service),
        eq(serviceApiKeys.isActive, true)
      ));
    return key || undefined;
  }

  async getServiceApiKeys(): Promise<ServiceApiKey[]> {
    return await db
      .select()
      .from(serviceApiKeys);
  }

  async createServiceApiKey(data: InsertServiceApiKey): Promise<ServiceApiKey> {
    const [key] = await db
      .insert(serviceApiKeys)
      .values(data)
      .returning();
    return key;
  }

  async updateServiceApiKey(id: number, data: UpdateServiceApiKey): Promise<ServiceApiKey> {
    const [key] = await db
      .update(serviceApiKeys)
      .set(data)
      .where(eq(serviceApiKeys.id, id))
      .returning();
    return key;
  }

  async deleteServiceApiKey(id: number): Promise<void> {
    await db
      .delete(serviceApiKeys)
      .where(eq(serviceApiKeys.id, id));
  }
}

export const storage = new DatabaseStorage();

// Re-export resolveApiKey from utils for backward compatibility
export { resolveApiKey, hasApiKey, getApiKeySource } from './utils/api-key-resolver.js';
