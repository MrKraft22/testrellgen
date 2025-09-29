import * as cron from 'node-cron';
import { storage } from './storage';

/**
 * Recurring Transaction Scheduler
 * 
 * This service runs as a background process to automatically create
 * daily transactions from recurring transaction templates based on
 * their schedule (weekly, monthly, yearly).
 * 
 * Features:
 * - Runs every hour to check for due recurring transactions
 * - Prevents duplicate transaction creation
 * - Handles errors gracefully
 * - Updates next occurrence dates automatically
 * - Supports all frequency types (weekly, monthly, yearly, custom)
 */

class RecurringTransactionScheduler {
  private isRunning = false;

  /**
   * Initialize and start the recurring transaction scheduler
   */
  public start(): void {
    // Run every hour at minute 0 (e.g., 01:00, 02:00, 03:00, etc.)
    // Format: "minute hour day month day-of-week"
    cron.schedule('0 * * * *', async () => {
      await this.processRecurringTransactions();
    }, {
      timezone: "UTC"
    });

    // Also run once on startup (after a 30 second delay to let server fully initialize)
    setTimeout(async () => {
      console.log('🚀 Running initial recurring transaction check...');
      await this.processRecurringTransactions();
    }, 30000);

    console.log('⏰ Recurring transaction scheduler started (runs every hour)');
  }

  /**
   * Manually trigger recurring transaction processing (for testing/debugging)
   */
  public async processRecurringTransactions(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ Recurring transaction processing already in progress, skipping...');
      return;
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      console.log('🔄 Starting recurring transaction processing...');
      
      const result = await storage.processAllDueRecurringTransactions();
      
      const duration = Date.now() - startTime;
      
      if (result.processed === 0) {
        console.log(`✅ No recurring transactions due for processing (${duration}ms)`);
      } else {
        console.log(`✅ Recurring transaction processing completed in ${duration}ms:`);
        console.log(`   📊 Processed: ${result.processed} transactions`);
        console.log(`   ✅ Created: ${result.created.length} daily transactions`);
        console.log(`   ❌ Errors: ${result.errors.length} failures`);
        
        // Log created transactions
        if (result.created.length > 0) {
          console.log('   📝 Created transactions:');
          result.created.forEach(tx => {
            console.log(`      - ${tx.description}: $${tx.amount} (${tx.category}) on ${tx.date}`);
          });
        }
        
        // Log errors
        if (result.errors.length > 0) {
          console.log('   🚨 Processing errors:');
          result.errors.forEach(error => {
            console.log(`      - Recurring TX ${error.recurringTxId}: ${error.error}`);
          });
        }
      }
      
    } catch (error: any) {
      console.error('❌ Fatal error in recurring transaction processing:', error.message);
      console.error(error.stack);
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Stop the recurring transaction scheduler
   */
  public stop(): void {
    cron.getTasks().forEach((task) => {
      task.stop();
    });
    console.log('⏹️ Recurring transaction scheduler stopped');
  }

  /**
   * Get scheduler status
   */
  public getStatus(): { isRunning: boolean; activeTasks: number } {
    return {
      isRunning: this.isRunning,
      activeTasks: cron.getTasks().size
    };
  }
}

// Export singleton instance
export const recurringScheduler = new RecurringTransactionScheduler();