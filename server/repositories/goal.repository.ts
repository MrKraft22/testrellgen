/**
 * Goal Repository
 * Handles goals and goal items operations
 */

import { eq, and, sql, desc } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  goals,
  goalItems,
  type Goal,
  type InsertGoal,
  type UpdateGoal,
  type GoalItem,
  type InsertGoalItem,
  type UpdateGoalItem,
} from '@shared/schema';

export class GoalRepository extends BaseRepository<Goal, InsertGoal, UpdateGoal> {
  protected getTable() {
    return goals;
  }

  protected getRepositoryName(): string {
    return 'GoalRepository';
  }

  /**
   * Find goals by couple
   * Returns goals with their items (solves N+1 problem)
   */
  async findByCouple(coupleId: number): Promise<(Goal & { items?: GoalItem[] })[]> {
    try {
      // Get all goals for the couple
      const coupleGoals = await this.db
        .select()
        .from(goals)
        .where(eq(goals.coupleId, coupleId))
        .orderBy(desc(goals.createdAt));

      // Get all items for these goals in one query (NO N+1!)
      if (coupleGoals.length === 0) {
        return [];
      }

      const goalIds = coupleGoals.map(g => g.id);
      const items = await this.db
        .select()
        .from(goalItems)
        .where(sql`${goalItems.goalId} = ANY(${goalIds})`);

      // Group items by goalId
      const itemsByGoalId = items.reduce((acc, item) => {
        if (!acc[item.goalId]) {
          acc[item.goalId] = [];
        }
        acc[item.goalId].push(item);
        return acc;
      }, {} as Record<number, GoalItem[]>);

      // Attach items to goals
      return coupleGoals.map(goal => ({
        ...goal,
        items: itemsByGoalId[goal.id] || []
      }));
    } catch (error) {
      this.logger.error('GoalRepository.findByCouple failed', error as Error, { coupleId });
      throw error;
    }
  }

  /**
   * Find single goal with items
   */
  async findByIdWithItems(id: number): Promise<(Goal & { items: GoalItem[] }) | null> {
    try {
      const goal = await this.findById(id);
      
      if (!goal) {
        return null;
      }

      const items = await this.db
        .select()
        .from(goalItems)
        .where(eq(goalItems.goalId, id))
        .orderBy(desc(goalItems.createdAt));

      return {
        ...goal,
        items
      };
    } catch (error) {
      this.logger.error('GoalRepository.findByIdWithItems failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Create goal with items
   * Atomic operation using transaction
   */
  async createWithItems(
    goalData: InsertGoal,
    items: Omit<InsertGoalItem, 'goalId'>[]
  ): Promise<Goal & { items: GoalItem[] }> {
    try {
      return await this.transaction(async (tx) => {
        // Create goal
        const [goal] = await tx
          .insert(goals)
          .values(goalData as any)
          .returning();

        // Create items
        const createdItems: GoalItem[] = [];
        if (items.length > 0) {
          const itemsWithGoalId = items.map(item => ({
            ...item,
            goalId: goal.id
          }));

          const insertedItems = await tx
            .insert(goalItems)
            .values(itemsWithGoalId as any)
            .returning();

          createdItems.push(...insertedItems);
        }

        this.logger.info('Goal with items created', {
          goalId: goal.id,
          itemsCount: createdItems.length
        });

        return {
          ...goal,
          items: createdItems
        };
      });
    } catch (error) {
      this.logger.error('GoalRepository.createWithItems failed', error as Error);
      throw error;
    }
  }

  /**
   * Calculate goal progress based on item costs
   */
  async calculateProgress(id: number): Promise<{
    totalBudget: number;
    totalCost: number;
    totalContributions: number;
    progress: number;
  }> {
    try {
      const goalWithItems = await this.findByIdWithItems(id);
      
      if (!goalWithItems) {
        throw new Error(`Goal ${id} not found`);
      }

      const totalBudget = parseFloat(goalWithItems.totalBudget);
      const totalCost = goalWithItems.items.reduce(
        (sum, item) => sum + parseFloat(item.cost),
        0
      );
      
      const totalContributions = goalWithItems.items.reduce(
        (sum, item) => 
          sum + 
          parseFloat(item.partnerAContribution || '0') + 
          parseFloat(item.partnerBContribution || '0'),
        0
      );

      const progress = totalBudget > 0 ? (totalContributions / totalBudget) * 100 : 0;

      return {
        totalBudget,
        totalCost,
        totalContributions,
        progress
      };
    } catch (error) {
      this.logger.error('GoalRepository.calculateProgress failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Get goal statistics for a couple
   */
  async getStatsByCouple(coupleId: number): Promise<{
    totalGoals: number;
    totalBudget: number;
    totalItemsCost: number;
  }> {
    try {
      const coupleGoals = await this.findByCouple(coupleId);

      const totalGoals = coupleGoals.length;
      
      const totalBudget = coupleGoals.reduce(
        (sum, g) => sum + parseFloat(g.totalBudget),
        0
      );

      const totalItemsCost = coupleGoals.reduce(
        (sum, g) => {
          const itemsCost = (g.items || []).reduce(
            (itemSum, item) => itemSum + parseFloat(item.cost),
            0
          );
          return sum + itemsCost;
        },
        0
      );

      return {
        totalGoals,
        totalBudget,
        totalItemsCost
      };
    } catch (error) {
      this.logger.error('GoalRepository.getStatsByCouple failed', error as Error, { coupleId });
      throw error;
    }
  }

  // ========== Goal Items Methods ==========

  /**
   * Create goal item
   */
  async createItem(data: InsertGoalItem): Promise<GoalItem> {
    try {
      const [item] = await this.db
        .insert(goalItems)
        .values(data as any)
        .returning();

      this.logger.info('Goal item created', {
        itemId: item.id,
        goalId: item.goalId
      });

      return item;
    } catch (error) {
      this.logger.error('GoalRepository.createItem failed', error as Error);
      throw error;
    }
  }

  /**
   * Update goal item
   */
  async updateItem(id: number, data: UpdateGoalItem): Promise<GoalItem> {
    try {
      const [item] = await this.db
        .update(goalItems)
        .set(data as any)
        .where(eq(goalItems.id, id))
        .returning();

      if (!item) {
        throw new Error(`Goal item ${id} not found`);
      }

      this.logger.info('Goal item updated', { itemId: id });

      return item;
    } catch (error) {
      this.logger.error('GoalRepository.updateItem failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Get goal item by ID
   */
  async getItemById(id: number): Promise<GoalItem | null> {
    try {
      const [item] = await this.db
        .select()
        .from(goalItems)
        .where(eq(goalItems.id, id))
        .limit(1);
      
      return item || null;
    } catch (error) {
      this.logger.error('GoalRepository.getItemById failed', error as Error);
      throw error;
    }
  }

  /**
   * Delete goal item
   */
  async deleteItem(id: number): Promise<void> {
    try {
      await this.db
        .delete(goalItems)
        .where(eq(goalItems.id, id));

      this.logger.info('Goal item deleted', { itemId: id });
    } catch (error) {
      this.logger.error('GoalRepository.deleteItem failed', error as Error);
      throw error;
    }
  }

  /**
   * Update goal item contributions
   */
  async updateItemContributions(
    id: number,
    partnerAContribution: string,
    partnerBContribution: string
  ): Promise<GoalItem> {
    try {
      const [updated] = await this.db
        .update(goalItems)
        .set({
          partnerAContribution,
          partnerBContribution
        })
        .where(eq(goalItems.id, id))
        .returning();

      if (!updated) {
        throw new Error(`Goal item ${id} not found`);
      }

      this.logger.info('Goal item contributions updated', { itemId: id });

      return updated;
    } catch (error) {
      this.logger.error('GoalRepository.updateItemContributions failed', error as Error, { id });
      throw error;
    }
  }
}
