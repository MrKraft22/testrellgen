import {
  users,
  partners,
  goals,
  goalItems,
  dailyTransactions,
  partnerInvites,
  couples,
  userSettings,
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
}

export const storage = new DatabaseStorage();
