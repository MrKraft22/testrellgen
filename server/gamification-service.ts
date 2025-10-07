import { storage } from './storage';
import { Achievement, Challenge, ActivityStreak, DailyTransaction, InsertAchievement, InsertChallenge, InsertActivityStreak } from '@shared/schema';
import { logger } from './logger';

interface AchievementCheck {
  type: string;
  condition: (value: number, target: number) => boolean;
  getValue: (userId: number) => Promise<number>;
}

export class GamificationService {
  private achievementChecks: Map<string, AchievementCheck> = new Map();

  constructor() {
    this.initializeAchievementChecks();
  }

  async checkAndUnlockAchievements(userId: number): Promise<Achievement[]> {
    try {
      const achievements = await storage.getAchievements(userId);
      const unlockedAchievements: Achievement[] = [];

      for (const achievement of achievements) {
        if (achievement.isUnlocked) continue;

        const check = this.achievementChecks.get(achievement.type);
        if (!check) continue;

        const currentValue = await check.getValue(userId);
        
        await storage.updateAchievement(achievement.id, { currentValue });

        if (check.condition(currentValue, achievement.targetValue)) {
          const updated = await storage.updateAchievement(achievement.id, {
            isUnlocked: true,
            unlockedAt: new Date().toISOString(),
          });
          unlockedAchievements.push(updated);
        }
      }

      return unlockedAchievements;
    } catch (error) {
      logger.error('Error checking achievements', error as Error);
      return [];
    }
  }

  async updateChallengeProgress(userId: number): Promise<Challenge[]> {
    try {
      const challenges = await storage.getChallenges(userId);
      const completedChallenges: Challenge[] = [];

      for (const challenge of challenges) {
        if (challenge.status !== 'active') continue;

        const now = new Date().toISOString().split('T')[0];
        if (now > challenge.endDate) {
          await storage.updateChallenge(challenge.id, {
            status: 'failed',
          });
          continue;
        }

        const currentValue = await this.getChallengeProgress(userId, challenge);
        await storage.updateChallenge(challenge.id, { currentValue });

        if (parseFloat(currentValue) >= parseFloat(challenge.targetValue)) {
          const updated = await storage.updateChallenge(challenge.id, {
            status: 'completed',
            isCompleted: true,
            completedAt: new Date().toISOString(),
          });
          completedChallenges.push(updated);
        }
      }

      return completedChallenges;
    } catch (error) {
      logger.error('Error updating challenge progress', error as Error);
      return [];
    }
  }

  async updateStreaks(userId: number): Promise<void> {
    try {
      const streaks = await storage.getActivityStreaks(userId);
      const today = new Date().toISOString().split('T')[0];

      for (const streak of streaks) {
        const shouldUpdateStreak = await this.checkStreakActivity(userId, streak.type, today);
        
        if (shouldUpdateStreak) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split('T')[0];
          
          const wasActiveYesterday = streak.lastActivityDate === yesterdayStr;
          const wasActiveToday = streak.lastActivityDate === today;

          if (!wasActiveToday) {
            const currentStreak = streak.currentStreak || 0;
            const newStreak = wasActiveYesterday ? currentStreak + 1 : 1;
            const longestStreak = Math.max(newStreak, streak.longestStreak || 0);
            const totalActiveDays = (streak.totalActiveDays || 0) + 1;

            await storage.updateActivityStreak(streak.id, {
              currentStreak: newStreak,
              longestStreak,
              lastActivityDate: today,
              totalActiveDays,
            });
          }
        } else {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split('T')[0];
          
          if (streak.lastActivityDate && streak.lastActivityDate < yesterdayStr) {
            await storage.updateActivityStreak(streak.id, {
              currentStreak: 0,
            });
          }
        }
      }
    } catch (error) {
      logger.error('Error updating streaks', error as Error);
    }
  }

  async getTotalPoints(userId: number): Promise<number> {
    try {
      const achievements = await storage.getAchievements(userId);
      const challenges = await storage.getChallenges(userId);

      const achievementPoints = achievements
        .filter(a => a.isUnlocked)
        .reduce((sum, a) => sum + (a.points || 0), 0);

      const challengePoints = challenges
        .filter(c => c.isCompleted)
        .reduce((sum, c) => sum + (c.rewardPoints || 0), 0);

      return achievementPoints + challengePoints;
    } catch (error) {
      logger.error('Error getting total points', error as Error);
      return 0;
    }
  }

  async createDefaultAchievements(userId: number): Promise<void> {
    try {
      const defaultAchievements: Omit<InsertAchievement, 'userId'>[] = [
        {
          type: 'first_transaction',
          title: '🎯 Первый шаг',
          description: 'Добавьте первую транзакцию',
          targetValue: 1,
          category: 'transactions',
          difficulty: 'easy',
          points: 10,
          icon: '🎯',
        },
        {
          type: 'transaction_10',
          title: '📝 Активный пользователь',
          description: 'Добавьте 10 транзакций',
          targetValue: 10,
          category: 'transactions',
          difficulty: 'easy',
          points: 25,
          icon: '📝',
        },
        {
          type: 'transaction_50',
          title: '💪 Дисциплинированный',
          description: 'Добавьте 50 транзакций',
          targetValue: 50,
          category: 'transactions',
          difficulty: 'medium',
          points: 50,
          icon: '💪',
        },
        {
          type: 'transaction_100',
          title: '🏆 Мастер учета',
          description: 'Добавьте 100 транзакций',
          targetValue: 100,
          category: 'transactions',
          difficulty: 'hard',
          points: 100,
          icon: '🏆',
        },
        {
          type: 'first_budget',
          title: '💰 Планировщик',
          description: 'Создайте первый бюджет',
          targetValue: 1,
          category: 'budgets',
          difficulty: 'easy',
          points: 15,
          icon: '💰',
        },
        {
          type: 'budget_kept',
          title: '🎖️ Бюджетный воин',
          description: 'Соблюдите бюджет в течение месяца',
          targetValue: 1,
          category: 'budgets',
          difficulty: 'medium',
          points: 75,
          icon: '🎖️',
        },
        {
          type: 'streak_7',
          title: '🔥 Неделя на максимуме',
          description: 'Добавляйте транзакции 7 дней подряд',
          targetValue: 7,
          category: 'streaks',
          difficulty: 'medium',
          points: 50,
          icon: '🔥',
        },
        {
          type: 'streak_30',
          title: '⭐ Месяц дисциплины',
          description: 'Добавляйте транзакции 30 дней подряд',
          targetValue: 30,
          category: 'streaks',
          difficulty: 'hard',
          points: 150,
          icon: '⭐',
        },
        {
          type: 'savings_10000',
          title: '💎 Накопитель',
          description: 'Накопите 10,000 за месяц',
          targetValue: 10000,
          category: 'savings',
          difficulty: 'hard',
          points: 100,
          icon: '💎',
        },
        {
          type: 'savings_50000',
          title: '👑 Финансовый гуру',
          description: 'Накопите 50,000 за месяц',
          targetValue: 50000,
          category: 'savings',
          difficulty: 'legendary',
          points: 250,
          icon: '👑',
        },
      ];

      for (const achievement of defaultAchievements) {
        await storage.createAchievement({
          ...achievement,
          userId,
        });
      }
    } catch (error) {
      logger.error('Error creating default achievements', error as Error);
    }
  }

  async createDefaultStreaks(userId: number): Promise<void> {
    try {
      const streakTypes: Array<InsertActivityStreak['type']> = [
        'daily_logging',
        'weekly_budgeting',
        'monthly_review',
      ];

      for (const type of streakTypes) {
        await storage.createActivityStreak({
          userId,
          type,
          currentStreak: 0,
          longestStreak: 0,
          lastActivityDate: null,
          totalActiveDays: 0,
        });
      }
    } catch (error) {
      logger.error('Error creating default streaks', error as Error);
    }
  }

  private async getChallengeProgress(userId: number, challenge: Challenge): Promise<string> {
    if (challenge.type === 'save_amount') {
      const transactions = await storage.getDailyTransactions(
        userId,
        challenge.startDate,
        challenge.endDate
      );
      const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
      const expenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
      return (income - expenses).toFixed(2);
    }

    if (challenge.type === 'limit_spending') {
      const transactions = await storage.getDailyTransactions(
        userId,
        challenge.startDate,
        challenge.endDate
      );
      const expenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
      return expenses.toFixed(2);
    }

    if (challenge.type === 'no_category') {
      const transactions = await storage.getDailyTransactions(
        userId,
        challenge.startDate,
        challenge.endDate
      );
      const categoryExpenses = transactions
        .filter(t => t.type === 'expense' && (t.category || 'Разное') === challenge.category)
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);
      return categoryExpenses.toFixed(2);
    }

    return '0';
  }

  private async checkStreakActivity(userId: number, streakType: string, date: string): Promise<boolean> {
    if (streakType === 'daily_logging') {
      const transactions = await storage.getDailyTransactions(userId, date, date);
      return transactions.length > 0;
    }

    if (streakType === 'weekly_budgeting') {
      const budgets = await storage.getBudgetLimits(userId);
      return budgets.length > 0;
    }

    if (streakType === 'monthly_review') {
      return false;
    }

    return false;
  }

  private initializeAchievementChecks(): void {
    this.achievementChecks.set('first_transaction', {
      type: 'first_transaction',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const transactions = await storage.getDailyTransactions(userId);
        return transactions.length;
      },
    });

    this.achievementChecks.set('transaction_10', {
      type: 'transaction_10',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const transactions = await storage.getDailyTransactions(userId);
        return transactions.length;
      },
    });

    this.achievementChecks.set('transaction_50', {
      type: 'transaction_50',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const transactions = await storage.getDailyTransactions(userId);
        return transactions.length;
      },
    });

    this.achievementChecks.set('transaction_100', {
      type: 'transaction_100',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const transactions = await storage.getDailyTransactions(userId);
        return transactions.length;
      },
    });

    this.achievementChecks.set('first_budget', {
      type: 'first_budget',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const budgets = await storage.getBudgetLimits(userId);
        return budgets.length;
      },
    });

    this.achievementChecks.set('budget_kept', {
      type: 'budget_kept',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

        const budgets = await storage.getBudgetLimits(userId);
        let keptCount = 0;

        for (const budget of budgets) {
          const transactions = await storage.getDailyTransactions(userId, startOfMonth, endOfMonth);
          const budgetCategory = budget.category?.name || '';
          const categoryExpenses = transactions
            .filter(t => t.type === 'expense' && (t.category || '') === budgetCategory)
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);

          if (categoryExpenses <= parseFloat(budget.monthlyLimit)) {
            keptCount++;
          }
        }

        return keptCount;
      },
    });

    this.achievementChecks.set('streak_7', {
      type: 'streak_7',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const streaks = await storage.getActivityStreaks(userId);
        const dailyStreak = streaks.find(s => s.type === 'daily_logging');
        return dailyStreak?.currentStreak || 0;
      },
    });

    this.achievementChecks.set('streak_30', {
      type: 'streak_30',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const streaks = await storage.getActivityStreaks(userId);
        const dailyStreak = streaks.find(s => s.type === 'daily_logging');
        return dailyStreak?.currentStreak || 0;
      },
    });

    this.achievementChecks.set('savings_10000', {
      type: 'savings_10000',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

        const transactions = await storage.getDailyTransactions(userId, startOfMonth, endOfMonth);
        const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const expenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        return income - expenses;
      },
    });

    this.achievementChecks.set('savings_50000', {
      type: 'savings_50000',
      condition: (value, target) => value >= target,
      getValue: async (userId) => {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

        const transactions = await storage.getDailyTransactions(userId, startOfMonth, endOfMonth);
        const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const expenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        return income - expenses;
      },
    });
  }
}

export const gamificationService = new GamificationService();
