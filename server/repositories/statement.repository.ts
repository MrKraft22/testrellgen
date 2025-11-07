/**
 * Statement Repository
 * Handles bank statement uploads and processing
 */

import { eq, and, desc, sql } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  statementUploads,
  type StatementUpload,
  type InsertStatementUpload,
  type UpdateStatementUpload,
} from '@shared/schema';

export class StatementRepository extends BaseRepository<
  StatementUpload,
  InsertStatementUpload,
  UpdateStatementUpload
> {
  protected getTable() {
    return statementUploads;
  }

  protected getRepositoryName(): string {
    return 'StatementRepository';
  }

  /**
   * Find statement uploads by user
   */
  async findByUser(userId: number): Promise<StatementUpload[]> {
    try {
      return await this.db
        .select()
        .from(statementUploads)
        .where(eq(statementUploads.userId, userId))
        .orderBy(desc(statementUploads.createdAt));
    } catch (error) {
      this.logger.error('StatementRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find statement uploads by status
   */
  async findByStatus(userId: number, status: string): Promise<StatementUpload[]> {
    try {
      return await this.db
        .select()
        .from(statementUploads)
        .where(
          and(
            eq(statementUploads.userId, userId),
            eq(statementUploads.status, status)
          )
        )
        .orderBy(desc(statementUploads.createdAt));
    } catch (error) {
      this.logger.error('StatementRepository.findByStatus failed', error as Error, {
        userId,
        status
      });
      throw error;
    }
  }

  /**
   * Find pending uploads for processing
   */
  async findPending(): Promise<StatementUpload[]> {
    try {
      return await this.db
        .select()
        .from(statementUploads)
        .where(eq(statementUploads.status, 'pending'))
        .orderBy(statementUploads.createdAt);
    } catch (error) {
      this.logger.error('StatementRepository.findPending failed', error as Error);
      throw error;
    }
  }

  /**
   * Update statement status and processing info
   */
  async updateStatus(
    id: number,
    status: string,
    processingData?: {
      processedAt?: Date;
      createdTransactionsCount?: number;
      skippedTransactionsCount?: number;
      errorMessage?: string;
    }
  ): Promise<StatementUpload> {
    try {
      const [upload] = await this.db
        .update(statementUploads)
        .set({
          status,
          ...processingData
        } as any)
        .where(eq(statementUploads.id, id))
        .returning();

      if (!upload) {
        throw new Error(`Statement upload ${id} not found`);
      }

      this.logger.info('Statement status updated', {
        uploadId: id,
        status
      });

      return upload;
    } catch (error) {
      this.logger.error('StatementRepository.updateStatus failed', error as Error, { id, status });
      throw error;
    }
  }

  /**
   * Mark as processed
   */
  async markProcessed(
    id: number,
    processedCount: number,
    skippedCount: number
  ): Promise<StatementUpload> {
    try {
      return await this.updateStatus(id, 'completed', {
        processedAt: new Date(),
        createdTransactionsCount: processedCount,
        skippedTransactionsCount: skippedCount
      });
    } catch (error) {
      this.logger.error('StatementRepository.markProcessed failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Mark as failed
   */
  async markFailed(id: number, errorMessage: string): Promise<StatementUpload> {
    try {
      return await this.updateStatus(id, 'failed', {
        processedAt: new Date(),
        errorMessage
      });
    } catch (error) {
      this.logger.error('StatementRepository.markFailed failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Get processing statistics for user
   */
  async getStats(userId: number): Promise<{
    totalUploads: number;
    processed: number;
    pending: number;
    failed: number;
    totalProcessedTransactions: number;
  }> {
    try {
      const uploads = await this.findByUser(userId);

      const totalUploads = uploads.length;
      const processed = uploads.filter(u => u.status === 'processed').length;
      const pending = uploads.filter(u => u.status === 'pending').length;
      const failed = uploads.filter(u => u.status === 'failed').length;

      const totalProcessedTransactions = uploads
        .filter(u => u.status === 'completed')
        .reduce((sum, u) => sum + (u.createdTransactionsCount || 0), 0);

      return {
        totalUploads,
        processed,
        pending,
        failed,
        totalProcessedTransactions
      };
    } catch (error) {
      this.logger.error('StatementRepository.getStats failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Get recent uploads for dashboard
   */
  async getRecent(userId: number, limit: number = 5): Promise<StatementUpload[]> {
    try {
      return await this.db
        .select()
        .from(statementUploads)
        .where(eq(statementUploads.userId, userId))
        .orderBy(desc(statementUploads.createdAt))
        .limit(limit);
    } catch (error) {
      this.logger.error('StatementRepository.getRecent failed', error as Error, { userId, limit });
      throw error;
    }
  }

  /**
   * Delete old processed uploads
   * Useful for cleanup
   */
  async deleteOldProcessed(daysOld: number = 90): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await this.db
        .delete(statementUploads)
        .where(
          and(
            eq(statementUploads.status, 'processed'),
            sql`${statementUploads.processedAt} < ${cutoffDate}`
          )
        )
        .returning();

      const count = result.length;

      this.logger.info('Old processed uploads deleted', { count, daysOld });

      return count;
    } catch (error) {
      this.logger.error('StatementRepository.deleteOldProcessed failed', error as Error, { daysOld });
      throw error;
    }
  }
}
