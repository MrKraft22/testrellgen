import * as cron from 'node-cron';
import { storage } from './storage';
import { logger } from './logger';
import { importMaybankTransactions } from './gmail-import-service';
import { isGmailConnected } from './gmail-service';

/**
 * Gmail Import Scheduler
 * 
 * This service runs as a background process to automatically import
 * Maybank transactions from Gmail every 15 minutes.
 * 
 * Features:
 * - Runs every 15 minutes to check for new emails
 * - Prevents duplicate imports via email ID tracking
 * - Auto-categorizes using learned merchant mappings
 * - Handles errors gracefully with logging
 */

class GmailImportScheduler {
  private isRunning = false;
  private userIds: number[] = [];

  /**
   * Initialize and start the Gmail import scheduler
   */
  public start(): void {
    // Run every 15 minutes (at minutes 0, 15, 30, 45)
    // Format: "minute hour day month day-of-week"
    cron.schedule('*/15 * * * *', async () => {
      await this.processGmailImports();
    }, {
      timezone: "UTC"
    });

    // Also run once on startup (after a 60 second delay to let server fully initialize)
    setTimeout(async () => {
      logger.info('🚀 Running initial Gmail import check...');
      await this.processGmailImports();
    }, 60000);

    logger.info('📧 Gmail import scheduler started (runs every 15 minutes)');
  }

  /**
   * Register a user for Gmail imports
   * This should be called when a user connects their Gmail account
   */
  public registerUser(userId: number): void {
    if (!this.userIds.includes(userId)) {
      this.userIds.push(userId);
      logger.info('📧 User registered for Gmail imports', { userId });
    }
  }

  /**
   * Unregister a user from Gmail imports
   */
  public unregisterUser(userId: number): void {
    const index = this.userIds.indexOf(userId);
    if (index > -1) {
      this.userIds.splice(index, 1);
      logger.info('📧 User unregistered from Gmail imports', { userId });
    }
  }

  /**
   * Process Gmail imports for all registered users
   */
  public async processGmailImports(): Promise<void> {
    if (this.isRunning) {
      logger.warn('⚠️ Gmail import processing already in progress, skipping...');
      return;
    }

    // Check if Gmail is connected
    const connected = await isGmailConnected();
    if (!connected) {
      logger.debug('Gmail not connected, skipping import check');
      return;
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      // For now, load all users and check who has Gmail enabled in settings
      // In the future, we can maintain a list of users who have enabled Gmail import
      const users = await storage.getUsers();
      const usersWithGmail: number[] = [];

      // Check user settings to see who has Gmail import enabled
      for (const user of users) {
        const settings = await storage.getUserSettings(user.id);
        // For MVP, we'll import for all users since we don't have a settings toggle yet
        // In production, add a settings field like 'enableGmailImport'
        usersWithGmail.push(user.id);
      }

      if (usersWithGmail.length === 0) {
        logger.debug('✅ No users with Gmail import enabled');
        return;
      }

      logger.info(`📧 Processing Gmail imports for ${usersWithGmail.length} user(s)`);

      let totalProcessed = 0;
      let totalFailed = 0;
      let totalTransactions = 0;

      for (const userId of usersWithGmail) {
        try {
          const result = await importMaybankTransactions(userId);
          
          totalProcessed += result.processed;
          totalFailed += result.failed;
          totalTransactions += result.transactions.length;

          if (result.processed > 0 || result.failed > 0) {
            logger.info('✅ Gmail import completed for user', {
              userId,
              processed: result.processed,
              failed: result.failed,
              transactions: result.transactions.length,
            });
          }

        } catch (error) {
          logger.error('❌ Gmail import failed for user', {
            userId,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      const duration = Date.now() - startTime;

      if (totalProcessed === 0 && totalFailed === 0) {
        logger.debug(`✅ No new emails to import (${duration}ms)`);
      } else {
        logger.info(`✅ Gmail import batch completed in ${duration}ms:`, {
          users: usersWithGmail.length,
          processed: totalProcessed,
          failed: totalFailed,
          transactions: totalTransactions,
        });
      }

    } catch (error) {
      logger.error('❌ Fatal error in Gmail import processing', {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Manually trigger Gmail import for a specific user (for testing/debugging)
   */
  public async processUserGmailImport(userId: number): Promise<void> {
    try {
      logger.info('🔄 Manual Gmail import triggered', { userId });
      const result = await importMaybankTransactions(userId);
      
      logger.info('✅ Manual Gmail import completed', {
        userId,
        result,
      });

    } catch (error) {
      logger.error('❌ Manual Gmail import failed', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Get scheduler status
   */
  public getStatus(): { 
    isRunning: boolean; 
    activeTasks: number;
    registeredUsers: number;
  } {
    return {
      isRunning: this.isRunning,
      activeTasks: cron.getTasks().size,
      registeredUsers: this.userIds.length,
    };
  }
}

// Export singleton instance
export const gmailScheduler = new GmailImportScheduler();
