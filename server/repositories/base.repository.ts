/**
 * Base Repository - Abstract class for all repositories
 * Provides common CRUD operations and utilities
 * 
 * Benefits:
 * - DRY: Common code in one place
 * - Consistent API across all repositories
 * - Easy to add features (caching, logging, etc.)
 * - Type-safe operations
 */

import { db } from '../db.js';
import { logger } from '../logger.js';
import { sql, eq, type SQL } from 'drizzle-orm';

export interface IBaseRepository<TSelect, TInsert, TUpdate> {
  findById(id: number): Promise<TSelect | null>;
  findMany(options?: FindManyOptions): Promise<TSelect[]>;
  create(data: TInsert): Promise<TSelect>;
  update(id: number, data: TUpdate): Promise<TSelect>;
  delete(id: number): Promise<void>;
  count(where?: SQL): Promise<number>;
}

export interface FindManyOptions {
  limit?: number;
  offset?: number;
  orderBy?: SQL;
  where?: SQL;
}

/**
 * Abstract Base Repository
 * Extend this class for domain-specific repositories
 */
export abstract class BaseRepository<TSelect, TInsert, TUpdate> 
  implements IBaseRepository<TSelect, TInsert, TUpdate> {
  
  protected db = db;
  protected logger = logger;

  /**
   * Get the table reference
   * Must be implemented by child classes
   */
  protected abstract getTable(): any;

  /**
   * Get repository name for logging
   */
  protected abstract getRepositoryName(): string;

  /**
   * Find entity by ID
   * Note: Must be implemented in child classes for proper typing
   */
  async findById(id: number): Promise<TSelect | null> {
    try {
      const [result] = await this.db
        .select()
        .from(this.getTable())
        .where(sql`${this.getTable()}.id = ${id}`)
        .limit(1);
      
      return result || null;
    } catch (error) {
      this.logger.error(`${this.getRepositoryName()}.findById failed`, error as Error, { id });
      throw error;
    }
  }

  /**
   * Find multiple entities with optional filters
   */
  async findMany(options: FindManyOptions = {}): Promise<TSelect[]> {
    try {
      const { limit, offset, orderBy, where } = options;
      
      let query: any = this.db.select().from(this.getTable());
      
      if (where) {
        query = query.where(where);
      }
      
      if (orderBy) {
        query = query.orderBy(orderBy);
      }
      
      if (limit) {
        query = query.limit(limit);
      }
      
      if (offset) {
        query = query.offset(offset);
      }
      
      const results = await query;
      return results as TSelect[];
    } catch (error) {
      this.logger.error(`${this.getRepositoryName()}.findMany failed`, error as Error, options);
      throw error;
    }
  }

  /**
   * Create new entity
   */
  async create(data: TInsert): Promise<TSelect> {
    try {
      const results: any = await this.db
        .insert(this.getTable())
        .values(data as any)
        .returning();
      
      const result = results[0] as TSelect;
      
      this.logger.info(`${this.getRepositoryName()}.create`, {
        id: (result as any).id
      });
      
      return result;
    } catch (error) {
      this.logger.error(`${this.getRepositoryName()}.create failed`, error as Error);
      throw error;
    }
  }

  /**
   * Update entity by ID
   */
  async update(id: number, data: TUpdate): Promise<TSelect> {
    try {
      const table = this.getTable();
      const [result] = await this.db
        .update(table)
        .set(data as any)
        .where(sql`${table}.id = ${id}`)
        .returning();
      
      if (!result) {
        throw new Error(`${this.getRepositoryName()}: Entity with id ${id} not found`);
      }
      
      this.logger.info(`${this.getRepositoryName()}.update`, { id });
      
      return result as TSelect;
    } catch (error) {
      this.logger.error(`${this.getRepositoryName()}.update failed`, error as Error, { id });
      throw error;
    }
  }

  /**
   * Delete entity by ID
   */
  async delete(id: number): Promise<void> {
    try {
      const table = this.getTable();
      await this.db
        .delete(table)
        .where(sql`${table}.id = ${id}`);
      
      this.logger.info(`${this.getRepositoryName()}.delete`, { id });
    } catch (error) {
      this.logger.error(`${this.getRepositoryName()}.delete failed`, error as Error, { id });
      throw error;
    }
  }

  /**
   * Count entities with optional filter
   */
  async count(where?: SQL): Promise<number> {
    try {
      let query = this.db.select({ count: (this.getTable() as any).id }).from(this.getTable());
      
      if (where) {
        query = query.where(where) as any;
      }
      
      const [result] = await query;
      return result?.count || 0;
    } catch (error) {
      this.logger.error(`${this.getRepositoryName()}.count failed`, error as Error);
      throw error;
    }
  }

  /**
   * Check if entity exists
   */
  async exists(id: number): Promise<boolean> {
    const entity = await this.findById(id);
    return entity !== null;
  }

  /**
   * Execute in transaction
   * Useful for operations that need to be atomic
   */
  protected async transaction<T>(callback: (tx: any) => Promise<T>): Promise<T> {
    return await this.db.transaction(callback);
  }
}
