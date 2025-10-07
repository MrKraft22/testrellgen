import * as cron from 'node-cron';
import { storage } from './storage';
import { notificationService } from './notification-service';
import { logger } from './logger';
import type { FuturePurchase, PurchaseNotification } from '@shared/schema';

/**
 * Purchase Notification Scheduler
 * 
 * This service runs daily to send reminders for upcoming purchases:
 * - 3 days before: Low urgency reminder
 * - 1 day before: Medium urgency reminder  
 * - Same day (before 12:00 PM): High urgency reminder
 * 
 * Features:
 * - Runs every day at 10:00 AM (UTC)
 * - Prevents duplicate notifications using purchase_notifications table
 * - Only sends notifications for active, unpurchased items with target dates
 * - Handles errors gracefully with detailed logging
 */

class PurchaseNotificationScheduler {
  private isRunning = false;

  /**
   * Initialize and start the purchase notification scheduler
   */
  public start(): void {
    // Run every day at 10:00 AM UTC (cron format: "minute hour * * *")
    // This ensures notifications are sent in the morning
    cron.schedule('0 10 * * *', async () => {
      await this.processPurchaseNotifications();
    }, {
      timezone: "UTC"
    });

    // Also run once on startup (after a 45 second delay to let server fully initialize)
    setTimeout(async () => {
      console.log('🚀 Running initial purchase notification check...');
      await this.processPurchaseNotifications();
    }, 45000);

    console.log('📅 Purchase notification scheduler started (runs daily at 10:00 AM UTC)');
  }

  /**
   * Manually trigger purchase notification processing (for testing/debugging)
   */
  public async processPurchaseNotifications(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ Purchase notification processing already in progress, skipping...');
      return;
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      console.log('📬 Starting purchase notification processing...');
      
      const result = await this.checkAndSendNotifications();
      
      const duration = Date.now() - startTime;
      
      if (result.sent === 0) {
        console.log(`✅ No purchase notifications to send (${duration}ms)`);
      } else {
        console.log(`✅ Purchase notification processing completed in ${duration}ms:`);
        console.log(`   📊 Checked: ${result.checked} purchases`);
        console.log(`   📤 Sent: ${result.sent} notifications`);
        console.log(`   ⏭️  Skipped: ${result.skipped} (already sent)`);
        console.log(`   ❌ Errors: ${result.errors.length} failures`);
        
        // Log sent notifications
        if (result.sentDetails.length > 0) {
          console.log('   📝 Sent notifications:');
          result.sentDetails.forEach(detail => {
            console.log(`      - ${detail.purchaseTitle} (${detail.daysUntil} days) to user ${detail.userId}`);
          });
        }
        
        // Log errors
        if (result.errors.length > 0) {
          console.log('   🚨 Processing errors:');
          result.errors.forEach(error => {
            console.log(`      - Purchase ${error.purchaseId}: ${error.error}`);
          });
        }
      }
      
    } catch (error: any) {
      logger.error('Fatal error in purchase notification processing', error as Error);
      console.error('❌ Fatal error in purchase notification processing:', error.message);
      console.error(error.stack);
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Check all purchases and send notifications where needed
   */
  private async checkAndSendNotifications(): Promise<{
    checked: number;
    sent: number;
    skipped: number;
    sentDetails: Array<{ purchaseTitle: string; daysUntil: number; userId: number }>;
    errors: Array<{ purchaseId: number; error: string }>;
  }> {
    const result = {
      checked: 0,
      sent: 0,
      skipped: 0,
      sentDetails: [] as Array<{ purchaseTitle: string; daysUntil: number; userId: number }>,
      errors: [] as Array<{ purchaseId: number; error: string }>,
    };

    try {
      // Get today's date in YYYY-MM-DD format
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = this.formatDate(today);

      // Calculate dates for notifications (3 days, 1 day, same day)
      const in3Days = new Date(today);
      in3Days.setDate(today.getDate() + 3);
      const in3DaysStr = this.formatDate(in3Days);

      const in1Day = new Date(today);
      in1Day.setDate(today.getDate() + 1);
      const in1DayStr = this.formatDate(in1Day);

      // Get all active, unpurchased future purchases with target dates and userId
      const allPurchases = await storage.getAllFuturePurchases();
      const activePurchases = allPurchases.filter(
        (p: FuturePurchase) => p.isActive && !p.isPurchased && p.targetDate && p.userId !== null
      );

      result.checked = activePurchases.length;

      for (const purchase of activePurchases) {
        try {
          // Skip if userId is null (type guard)
          if (!purchase.userId) {
            continue;
          }

          const targetDateStr = purchase.targetDate as unknown as string;
          
          // Determine notification type based on target date
          let notificationType: '3_days' | '1_day' | 'same_day' | null = null;
          let daysUntil = 0;

          if (targetDateStr === in3DaysStr) {
            notificationType = '3_days';
            daysUntil = 3;
          } else if (targetDateStr === in1DayStr) {
            notificationType = '1_day';
            daysUntil = 1;
          } else if (targetDateStr === todayStr) {
            notificationType = 'same_day';
            daysUntil = 0;
          }

          // Skip if no notification needed for this date
          if (!notificationType) {
            continue;
          }

          // Check if notification already sent for this purchase/type/date
          const alreadySent = await this.hasNotificationBeenSent(
            purchase.id,
            notificationType,
            todayStr
          );

          if (alreadySent) {
            result.skipped++;
            continue;
          }

          // Send notification
          await notificationService.notifyPurchaseReminder(
            purchase.id,
            purchase.userId,
            purchase.title,
            Number(purchase.amount),
            targetDateStr,
            daysUntil
          );

          // Record that notification was sent
          await this.recordNotificationSent(
            purchase.id,
            purchase.userId,
            notificationType,
            todayStr
          );

          result.sent++;
          result.sentDetails.push({
            purchaseTitle: purchase.title,
            daysUntil,
            userId: purchase.userId,
          });

          logger.info('Purchase notification sent', {
            purchaseId: purchase.id,
            userId: purchase.userId,
            type: notificationType,
            targetDate: targetDateStr,
          });
        } catch (error: any) {
          result.errors.push({
            purchaseId: purchase.id,
            error: error.message || 'Unknown error',
          });
          logger.error('Error processing purchase notification', error as Error, {
            purchaseId: purchase.id,
          });
        }
      }
    } catch (error: any) {
      logger.error('Error in checkAndSendNotifications', error as Error);
      throw error;
    }

    return result;
  }

  /**
   * Check if notification has already been sent
   */
  private async hasNotificationBeenSent(
    purchaseId: number,
    notificationType: '3_days' | '1_day' | 'same_day',
    scheduledFor: string
  ): Promise<boolean> {
    try {
      const notifications = await storage.getPurchaseNotifications(purchaseId);
      
      return notifications.some(
        (n: PurchaseNotification) =>
          n.notificationType === notificationType &&
          n.scheduledFor === scheduledFor &&
          n.success
      );
    } catch (error) {
      logger.error('Error checking notification status', error as Error, {
        purchaseId,
        notificationType,
      });
      return false; // If we can't check, err on the side of sending
    }
  }

  /**
   * Record that a notification was sent
   */
  private async recordNotificationSent(
    purchaseId: number,
    userId: number,
    notificationType: '3_days' | '1_day' | 'same_day',
    scheduledFor: string
  ): Promise<void> {
    try {
      await storage.createPurchaseNotification({
        purchaseId,
        userId,
        notificationType,
        scheduledFor: scheduledFor as any, // scheduledFor is string in YYYY-MM-DD format
        sentAt: new Date().toISOString() as any,
        success: true,
        errorMessage: null,
      });
    } catch (error) {
      logger.error('Error recording notification', error as Error, {
        purchaseId,
        notificationType,
      });
      // Don't throw - notification was sent successfully even if we couldn't record it
    }
  }

  /**
   * Format date as YYYY-MM-DD
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Stop the purchase notification scheduler
   */
  public stop(): void {
    cron.getTasks().forEach((task) => {
      task.stop();
    });
    console.log('⏹️ Purchase notification scheduler stopped');
  }

  /**
   * Get scheduler status
   */
  public getStatus(): { isRunning: boolean; activeTasks: number } {
    return {
      isRunning: this.isRunning,
      activeTasks: cron.getTasks().size,
    };
  }
}

// Export singleton instance
export const purchaseNotificationScheduler = new PurchaseNotificationScheduler();
