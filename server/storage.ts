import {
  partners,
  goals,
  goalItems,
  dailyTransactions,
  partnerInvites,
  type Partner,
  type InsertPartner,
  type UpdatePartner,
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
} from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, lte } from "drizzle-orm";

export interface IStorage {
  // Partner operations
  getPartners(): Promise<Partner[]>;
  getPartner(id: number): Promise<Partner | undefined>;
  createPartner(partner: InsertPartner): Promise<Partner>;
  updatePartner(id: number, partner: UpdatePartner): Promise<Partner>;
  
  // Goal operations
  getGoals(): Promise<GoalWithItems[]>;
  getGoal(id: number): Promise<GoalWithItems | undefined>;
  createGoal(goal: InsertGoal): Promise<Goal>;
  updateGoal(id: number, goal: UpdateGoal): Promise<Goal>;
  deleteGoal(id: number): Promise<void>;
  
  // Goal item operations
  getGoalItems(goalId: number): Promise<GoalItem[]>;
  createGoalItem(goalItem: InsertGoalItem): Promise<GoalItem>;
  updateGoalItem(id: number, goalItem: UpdateGoalItem): Promise<GoalItem>;
  deleteGoalItem(id: number): Promise<void>;
  
  // Daily transaction operations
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
}

export class DatabaseStorage implements IStorage {
  // Partner operations
  async getPartners(): Promise<Partner[]> {
    return await db.select().from(partners);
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
}

export const storage = new DatabaseStorage();
