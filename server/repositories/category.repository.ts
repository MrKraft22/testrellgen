/**
 * Category Repository
 * Handles categories and category rules operations
 */

import { eq, and, or, desc, sql, inArray } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  categories,
  categoryRules,
  type Category,
  type InsertCategory,
  type UpdateCategory,
  type CategoryRule,
  type InsertCategoryRule,
  type UpdateCategoryRule,
} from '@shared/schema';

export class CategoryRepository extends BaseRepository<Category, InsertCategory, UpdateCategory> {
  protected getTable() {
    return categories;
  }

  protected getRepositoryName(): string {
    return 'CategoryRepository';
  }

  /**
   * Find categories by user
   */
  async findByUser(userId: number): Promise<Category[]> {
    try {
      return await this.db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.userId, userId),
            eq(categories.isActive, true)
          )
        )
        .orderBy(desc(categories.usageCount), categories.name);
    } catch (error) {
      this.logger.error('CategoryRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find system categories
   */
  async findSystem(): Promise<Category[]> {
    try {
      return await this.db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.isSystem, true),
            eq(categories.isActive, true)
          )
        )
        .orderBy(categories.name);
    } catch (error) {
      this.logger.error('CategoryRepository.findSystem failed', error as Error);
      throw error;
    }
  }

  /**
   * Find all categories available to user (system + user's own)
   */
  async findAllAvailable(userId: number): Promise<Category[]> {
    try {
      return await this.db
        .select()
        .from(categories)
        .where(
          and(
            or(
              eq(categories.userId, userId),
              eq(categories.isSystem, true)
            ),
            eq(categories.isActive, true)
          )
        )
        .orderBy(desc(categories.usageCount), categories.name);
    } catch (error) {
      this.logger.error('CategoryRepository.findAllAvailable failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find categories by type
   */
  async findByType(userId: number, type: string): Promise<Category[]> {
    try {
      return await this.db
        .select()
        .from(categories)
        .where(
          and(
            or(
              eq(categories.userId, userId),
              eq(categories.isSystem, true)
            ),
            eq(categories.type, type),
            eq(categories.isActive, true)
          )
        )
        .orderBy(desc(categories.usageCount), categories.name);
    } catch (error) {
      this.logger.error('CategoryRepository.findByType failed', error as Error, { userId, type });
      throw error;
    }
  }

  /**
   * Find category by name
   */
  async findByName(userId: number, name: string): Promise<Category | null> {
    try {
      const [category] = await this.db
        .select()
        .from(categories)
        .where(
          and(
            or(
              eq(categories.userId, userId),
              eq(categories.isSystem, true)
            ),
            sql`LOWER(${categories.name}) = LOWER(${name})`
          )
        )
        .limit(1);

      return category || null;
    } catch (error) {
      this.logger.error('CategoryRepository.findByName failed', error as Error, { userId, name });
      throw error;
    }
  }

  /**
   * Increment category usage count
   */
  async incrementUsageCount(id: number): Promise<void> {
    try {
      await this.db
        .update(categories)
        .set({
          usageCount: sql`${categories.usageCount} + 1`
        })
        .where(eq(categories.id, id));

      this.logger.info('Category usage incremented', { categoryId: id });
    } catch (error) {
      this.logger.error('CategoryRepository.incrementUsageCount failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Get most used categories
   */
  async getMostUsed(userId: number, limit: number = 10): Promise<Category[]> {
    try {
      return await this.db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.userId, userId),
            eq(categories.isActive, true)
          )
        )
        .orderBy(desc(categories.usageCount))
        .limit(limit);
    } catch (error) {
      this.logger.error('CategoryRepository.getMostUsed failed', error as Error, { userId, limit });
      throw error;
    }
  }

  /**
   * Get categories statistics
   */
  async getStats(userId: number): Promise<{
    totalCategories: number;
    userCategories: number;
    systemCategories: number;
    byType: Record<string, number>;
  }> {
    try {
      const allCategories = await this.findAllAvailable(userId);
      
      const userCategories = allCategories.filter(c => c.userId === userId).length;
      const systemCategories = allCategories.filter(c => c.isSystem).length;

      const byType: Record<string, number> = {};
      allCategories.forEach(cat => {
        byType[cat.type] = (byType[cat.type] || 0) + 1;
      });

      return {
        totalCategories: allCategories.length,
        userCategories,
        systemCategories,
        byType
      };
    } catch (error) {
      this.logger.error('CategoryRepository.getStats failed', error as Error, { userId });
      throw error;
    }
  }

  // ========== Category Rules Methods ==========

  /**
   * Find rules by category
   */
  async findRulesByCategory(categoryId: number): Promise<CategoryRule[]> {
    try {
      return await this.db
        .select()
        .from(categoryRules)
        .where(
          and(
            eq(categoryRules.categoryId, categoryId),
            eq(categoryRules.isActive, true)
          )
        )
        .orderBy(desc(categoryRules.priority));
    } catch (error) {
      this.logger.error('CategoryRepository.findRulesByCategory failed', error as Error, { categoryId });
      throw error;
    }
  }

  /**
   * Find category with rules
   */
  async findByIdWithRules(id: number): Promise<(Category & { rules: CategoryRule[] }) | null> {
    try {
      const category = await this.findById(id);
      
      if (!category) {
        return null;
      }

      const rules = await this.findRulesByCategory(id);

      return {
        ...category,
        rules
      };
    } catch (error) {
      this.logger.error('CategoryRepository.findByIdWithRules failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Create category with rules
   */
  async createWithRules(
    categoryData: InsertCategory,
    rules: Omit<InsertCategoryRule, 'categoryId'>[]
  ): Promise<Category & { rules: CategoryRule[] }> {
    try {
      return await this.transaction(async (tx) => {
        // Create category
        const [category] = await tx
          .insert(categories)
          .values(categoryData as any)
          .returning();

        // Create rules
        const createdRules: CategoryRule[] = [];
        if (rules.length > 0) {
          const rulesWithCategoryId = rules.map(rule => ({
            ...rule,
            categoryId: category.id
          }));

          const insertedRules = await tx
            .insert(categoryRules)
            .values(rulesWithCategoryId as any)
            .returning();

          createdRules.push(...insertedRules);
        }

        this.logger.info('Category with rules created', {
          categoryId: category.id,
          rulesCount: createdRules.length
        });

        return {
          ...category,
          rules: createdRules
        };
      });
    } catch (error) {
      this.logger.error('CategoryRepository.createWithRules failed', error as Error);
      throw error;
    }
  }

  /**
   * Create rule
   */
  async createRule(data: InsertCategoryRule): Promise<CategoryRule> {
    try {
      const [rule] = await this.db
        .insert(categoryRules)
        .values(data as any)
        .returning();

      this.logger.info('Category rule created', {
        ruleId: rule.id,
        categoryId: rule.categoryId
      });

      return rule;
    } catch (error) {
      this.logger.error('CategoryRepository.createRule failed', error as Error);
      throw error;
    }
  }

  /**
   * Update rule
   */
  async updateRule(id: number, data: UpdateCategoryRule): Promise<CategoryRule> {
    try {
      const [rule] = await this.db
        .update(categoryRules)
        .set(data as any)
        .where(eq(categoryRules.id, id))
        .returning();

      if (!rule) {
        throw new Error(`Category rule ${id} not found`);
      }

      this.logger.info('Category rule updated', { ruleId: id });

      return rule;
    } catch (error) {
      this.logger.error('CategoryRepository.updateRule failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Get rule by ID
   */
  async getRuleById(id: number): Promise<CategoryRule | null> {
    try {
      const [rule] = await this.db
        .select()
        .from(categoryRules)
        .where(eq(categoryRules.id, id))
        .limit(1);
      
      return rule || null;
    } catch (error) {
      this.logger.error('CategoryRepository.getRuleById failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Delete rule
   */
  async deleteRule(id: number): Promise<void> {
    try {
      await this.db
        .delete(categoryRules)
        .where(eq(categoryRules.id, id));

      this.logger.info('Category rule deleted', { ruleId: id });
    } catch (error) {
      this.logger.error('CategoryRepository.deleteRule failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Match transaction description to category using rules
   * Returns best matching category or null
   * ✅ OPTIMIZED: No N+1 - loads all rules in ONE query!
   */
  async matchDescription(description: string, userId: number): Promise<Category | null> {
    try {
      const availableCategories = await this.findAllAvailable(userId);
      
      if (availableCategories.length === 0) {
        return null;
      }

      // ✅ FIX N+1: Batch load ALL rules for ALL categories in ONE query!
      const categoryIds = availableCategories.map(c => c.id);
      const allRules = await this.db
        .select()
        .from(categoryRules)
        .where(
          and(
            inArray(categoryRules.categoryId, categoryIds),
            eq(categoryRules.isActive, true)
          )
        )
        .orderBy(desc(categoryRules.priority));

      // Group rules by category for fast lookup
      const rulesByCategory = new Map<number, CategoryRule[]>();
      for (const rule of allRules) {
        if (!rulesByCategory.has(rule.categoryId)) {
          rulesByCategory.set(rule.categoryId, []);
        }
        rulesByCategory.get(rule.categoryId)!.push(rule);
      }
      
      let bestMatch: { category: Category; score: number } | null = null;
      const descLower = description.toLowerCase();

      // Now iterate without additional queries
      for (const category of availableCategories) {
        const rules = rulesByCategory.get(category.id) || [];
        
        for (const rule of rules) {
          const keywords = rule.keywords || [];
          
          // Check keywords
          const matchedKeywords = keywords.filter(keyword => 
            descLower.includes(keyword.toLowerCase())
          );

          if (matchedKeywords.length > 0) {
            const score = parseFloat(rule.confidenceScore || '0.75') * matchedKeywords.length;
            
            if (!bestMatch || score > bestMatch.score) {
              bestMatch = { category, score };
            }
          }

          // Check pattern if exists
          if (rule.pattern) {
            try {
              const regex = new RegExp(rule.pattern, 'i');
              if (regex.test(description)) {
                const score = parseFloat(rule.confidenceScore || '0.75') * 2; // Pattern match is stronger
                
                if (!bestMatch || score > bestMatch.score) {
                  bestMatch = { category, score };
                }
              }
            } catch (error) {
              // Invalid regex pattern, skip
              this.logger.warn('Invalid regex pattern in category rule', {
                ruleId: rule.id,
                pattern: rule.pattern
              });
            }
          }
        }
      }

      return bestMatch ? bestMatch.category : null;
    } catch (error) {
      this.logger.error('CategoryRepository.matchDescription failed', error as Error, { description });
      throw error;
    }
  }
}
