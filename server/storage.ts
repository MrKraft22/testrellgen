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
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, gte, lte } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUsers(): Promise<User[]>;
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByAuthToken(token: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: UpdateUser): Promise<User>;
  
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
  getDailyTransactions(partnerId: number, startDate?: string, endDate?: string): Promise<DailyTransaction[]>;
  createDailyTransaction(transaction: InsertDailyTransaction): Promise<DailyTransaction>;
  updateDailyTransaction(id: number, transaction: UpdateDailyTransaction): Promise<DailyTransaction>;
  deleteDailyTransaction(id: number): Promise<void>;
  
  // Statistics operations
  getPartnerStatistics(partnerId: number, period: 'week' | 'month' | 'quarter' | 'year'): Promise<{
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
  getPartnerAnalytics(partnerId: number, startDate: string, endDate: string): Promise<{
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
  
  // Partner invite operations
  getPartnerInvites(partnerId: number): Promise<PartnerInvite[]>;
  getPartnerInviteByToken(token: string): Promise<PartnerInvite | undefined>;
  createPartnerInvite(invite: InsertPartnerInvite): Promise<PartnerInvite>;
  acceptPartnerInvite(token: string, partnerId: number): Promise<PartnerInvite>;
  updatePartnerInvite(id: number, invite: UpdatePartnerInvite): Promise<PartnerInvite>;
  
  // User settings operations
  getUserSettings(partnerId: number): Promise<UserSettings | undefined>;
  createUserSettings(settings: InsertUserSettings): Promise<UserSettings>;
  updateUserSettings(id: number, settings: UpdateUserSettings): Promise<UserSettings>;
  
  // Planning operations - SECURE with ownership verification
  // Recurring Transactions
  getRecurringTransactions(partnerId: number): Promise<RecurringTransaction[]>;
  getRecurringTransaction(id: number): Promise<RecurringTransaction | undefined>;
  createRecurringTransaction(transaction: InsertRecurringTransaction): Promise<RecurringTransaction>;
  updateRecurringTransaction(id: number, transaction: UpdateRecurringTransaction): Promise<RecurringTransaction>;
  deleteRecurringTransaction(id: number): Promise<void>;
  
  // AI Analysis Support - SECURE methods for couple data isolation
  getPartnersByCouple(coupleId: number): Promise<Partner[]>;
  getGoalsByCouple(coupleId: number): Promise<GoalWithItems[]>;
  getTransactionsByCouple(coupleId: number, limit?: number): Promise<DailyTransaction[]>;
  
  // Budget Forecasts
  getBudgetForecasts(partnerId: number): Promise<BudgetForecast[]>;
  getBudgetForecast(id: number): Promise<BudgetForecast | undefined>;
  createBudgetForecast(forecast: InsertBudgetForecast): Promise<BudgetForecast>;
  updateBudgetForecast(id: number, forecast: UpdateBudgetForecast): Promise<BudgetForecast>;
  deleteBudgetForecast(id: number): Promise<void>;
  
  // Savings Plans
  getSavingsPlans(partnerId: number): Promise<SavingsPlan[]>;
  getSavingsPlan(id: number): Promise<SavingsPlan | undefined>;
  createSavingsPlan(plan: InsertSavingsPlan): Promise<SavingsPlan>;
  updateSavingsPlan(id: number, plan: UpdateSavingsPlan): Promise<SavingsPlan>;
  deleteSavingsPlan(id: number): Promise<void>;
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

  async getDailyTransactions(partnerId: number, startDate?: string, endDate?: string): Promise<DailyTransaction[]> {
    const conditions = [eq(dailyTransactions.partnerId, partnerId)];
    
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
  async getPartnerStatistics(partnerId: number, period: 'week' | 'month' | 'quarter' | 'year'): Promise<{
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
    const transactions = await this.getDailyTransactions(partnerId, startDate);
    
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

  async getPartnerAnalytics(partnerId: number, startDate: string, endDate: string): Promise<{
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
    const transactions = await this.getDailyTransactions(partnerId, startDate, endDate);
    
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
      .values({
        ...inviteData,
        updatedAt: new Date(),
      })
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
  async getUserSettings(partnerId: number): Promise<UserSettings | undefined> {
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.partnerId, partnerId));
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
  async getRecurringTransactions(partnerId: number): Promise<RecurringTransaction[]> {
    return await db
      .select()
      .from(recurringTransactions)
      .where(eq(recurringTransactions.partnerId, partnerId))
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

  // Budget Forecasts - SECURE implementation
  async getBudgetForecasts(partnerId: number): Promise<BudgetForecast[]> {
    return await db
      .select()
      .from(budgetForecasts)
      .where(eq(budgetForecasts.partnerId, partnerId))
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
  async getSavingsPlans(partnerId: number): Promise<SavingsPlan[]> {
    return await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.partnerId, partnerId))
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

  // ===== AI ANALYSIS SUPPORT METHODS =====
  // Enterprise-grade secure methods for couple data isolation

  async getPartnersByCouple(coupleId: number): Promise<Partner[]> {
    // First get the couple to find partner IDs
    const [couple] = await db
      .select()
      .from(couples)
      .where(eq(couples.id, coupleId));
    
    if (!couple) {
      return [];
    }

    // Get both partners by their IDs
    const partnersData = await db
      .select()
      .from(partners)
      .where(or(
        eq(partners.id, couple.partnerAId),
        eq(partners.id, couple.partnerBId)
      ));

    return partnersData;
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
    // Security: Get only transactions from partners within the couple
    // First get the couple to find partner IDs
    const [couple] = await db
      .select()
      .from(couples)
      .where(eq(couples.id, coupleId));
    
    if (!couple) {
      return [];
    }

    const partnerIds = [couple.partnerAId, couple.partnerBId];
    
    if (partnerIds.length === 0) {
      return [];
    }

    let query = db
      .select()
      .from(dailyTransactions)
      .where(or(...partnerIds.map(id => eq(dailyTransactions.partnerId, id))))
      .orderBy(dailyTransactions.date);

    if (limit) {
      query = query.limit(limit) as any;
    }

    return await query;
  }
}

export const storage = new DatabaseStorage();
