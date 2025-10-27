import { storage } from './storage';
import { fetchMaybankEmails, markEmailAsRead, isGmailConnected } from './gmail-service';
import { parseMaybankEmail, normalizeMerchantName } from './maybank-parser';
import { logger } from './logger';
import { convertIdrToUsd } from './currency-service';

export interface GmailImportResult {
  totalEmails: number;        // Total emails found in Gmail for the period
  processed: number;          // Successfully processed and created transactions
  failed: number;             // Failed to parse or create transaction
  skipped: number;            // Already in cache (success)
  cached: number;             // Total from cache (skipped + retried failed)
  retried: number;            // Failed emails retried
  transactions: Array<{
    id: number;
    merchant: string;
    amount: number;
    needsReview: boolean;
  }>;
}

export interface ImportOptions {
  startDate?: Date;
  endDate?: Date;
  maxResults?: number;
  forceReparse?: boolean;     // Force reparse even for successfully processed emails
}

/**
 * Main Gmail import orchestration function with smart caching
 * @param userId - User ID
 * @param options - Import options including date range
 */
export async function importMaybankTransactions(
  userId: number, 
  options: ImportOptions = {}
): Promise<GmailImportResult> {
  const { 
    startDate, 
    endDate, 
    maxResults = 100, 
    forceReparse = false 
  } = options;
  
  const result: GmailImportResult = {
    totalEmails: 0,
    processed: 0,
    failed: 0,
    skipped: 0,
    cached: 0,
    retried: 0,
    transactions: [],
  };

  try {
    logger.info('🚀 Starting Maybank Gmail import', { 
      userId, 
      startDate: startDate?.toISOString(),
      endDate: endDate?.toISOString(),
      maxResults,
      forceReparse,
    });

    // Check if Gmail is connected
    const connected = await isGmailConnected();
    if (!connected) {
      logger.warn('⚠️ Gmail not connected, skipping import', { userId });
      return result;
    }

    // Fetch Maybank emails with date filters
    // When using date range, we don't filter by 'unread' to get all emails in period
    const emails = await fetchMaybankEmails({ 
      maxResults,
      startDate,
      endDate,
      unreadOnly: !startDate && !endDate, // Only filter unread if no date range specified
    });
    
    result.totalEmails = emails.length;

    if (emails.length === 0) {
      logger.info('✅ No new Maybank emails to process', { userId });
      return result;
    }

    logger.info(`📧 Processing ${emails.length} Maybank email(s)`, { userId });

    for (const email of emails) {
      try {
        // Check cache: existing import log for this email
        const existing = await storage.getGmailImportLogByEmailId(email.id);
        
        if (existing) {
          result.cached++;
          
          // If successfully processed and not forcing reparse, skip
          if (existing.status === 'success' && !forceReparse) {
            logger.debug('✅ Email already successfully processed, skipping', { 
              emailId: email.id,
              transactionId: existing.transactionId,
            });
            result.skipped++;
            continue;
          }
          
          // If failed previously, retry
          if (existing.status === 'failed') {
            logger.info('🔄 Retrying previously failed email', { 
              emailId: email.id,
              previousError: existing.errorMessage,
            });
            result.retried++;
          }
          
          // If forcing reparse, reprocess even successful ones
          if (forceReparse && existing.status === 'success') {
            logger.info('🔁 Force reparsing successfully processed email', { 
              emailId: email.id,
            });
          }
        }

        // Create or update import log entry
        let importLog = existing;
        if (!importLog) {
          importLog = await storage.createGmailImportLog({
            userId,
            emailId: email.id,
            emailSubject: email.subject,
            emailFrom: email.from,
            emailDate: email.date,
            rawEmailContent: email.body,
            status: 'pending',
          });
        } else {
          // Reset status to pending for retry/reparse
          await storage.updateGmailImportLog(importLog.id, {
            status: 'pending',
            errorMessage: null,
          });
        }

        // Parse email with AI
        const parsed = await parseMaybankEmail(email.subject, email.body, email.snippet);

        if (!parsed) {
          // Not a transaction email or parsing failed
          await storage.markGmailImportAsFailed(
            importLog.id,
            'Failed to parse email or not a transaction notification'
          );
          result.failed++;
          
          // Still mark as read to avoid reprocessing
          await markEmailAsRead(email.id);
          continue;
        }

        // Update import log with parsed data
        await storage.updateGmailImportLog(importLog.id, {
          parsedAmount: parsed.amount.toString(),
          parsedCurrency: parsed.currency,
          parsedMerchant: parsed.merchantName,
          parsedDate: parsed.date,
          parsedCategory: parsed.suggestedCategory,
          aiModel: 'claude-3-5-sonnet-20241022',
          aiConfidence: parsed.confidence.toString(),
        });

        // Convert currency to USD (Maybank always uses IDR)
        const amountUSD = parsed.currency === 'IDR' 
          ? await convertIdrToUsd(parsed.amount)
          : parsed.amount; // Already in USD or other currency

        // Normalize merchant name
        const normalizedMerchantName = normalizeMerchantName(parsed.merchantName);

        // Check for existing merchant category mapping
        const merchantCategory = await storage.getMerchantCategory(userId, normalizedMerchantName);

        let category: string | undefined;
        let needsReview = false;

        if (merchantCategory) {
          // Use learned category
          category = merchantCategory.categoryName;
          logger.info('✅ Using learned category for merchant', {
            merchant: normalizedMerchantName,
            category,
          });
          
          // Increment usage count
          await storage.incrementMerchantUsage(merchantCategory.id);
        } else {
          // Use AI-suggested category
          category = parsed.suggestedCategory;
          needsReview = parsed.confidence < 80; // Low confidence transactions need review
          
          logger.info('⚠️ No learned category, using AI suggestion', {
            merchant: normalizedMerchantName,
            category,
            confidence: parsed.confidence,
            needsReview,
          });
        }

        // Create transaction
        const transaction = await storage.createDailyTransaction({
          userId,
          partnerId: null,
          date: parsed.date.toISOString().split('T')[0],
          type: 'expense',
          amount: amountUSD,
          description: parsed.merchantName,
          category: category || 'Uncategorized',
          status: 'pending',
          originalCurrency: parsed.currency,
          originalAmount: parsed.amount,
          exchangeRate: (amountUSD / parsed.amount),
          merchantName: parsed.merchantName,
          source: 'gmail_import',
          needsReview,
        });

        // Mark import as processed
        await storage.markGmailImportAsProcessed(importLog.id, transaction.id);

        // Mark email as read
        await markEmailAsRead(email.id);

        result.processed++;
        result.transactions.push({
          id: transaction.id,
          merchant: parsed.merchantName,
          amount: amountUSD,
          needsReview,
        });

        logger.info('✅ Successfully imported transaction', {
          transactionId: transaction.id,
          merchant: parsed.merchantName,
          amount: amountUSD,
          needsReview,
        });

      } catch (error) {
        logger.error('❌ Error processing email', {
          emailId: email.id,
          error: error instanceof Error ? error.message : String(error),
        });
        result.failed++;
      }
    }

    logger.info('✅ Gmail import completed', {
      userId,
      total: result.totalEmails,
      processed: result.processed,
      failed: result.failed,
      skipped: result.skipped,
    });

    return result;

  } catch (error) {
    logger.error('❌ Gmail import failed', {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * Learn merchant category when user assigns/changes category
 * This creates or updates the merchant category mapping
 */
export async function learnMerchantCategory(
  userId: number,
  merchantName: string,
  category: string
): Promise<void> {
  try {
    const normalized = normalizeMerchantName(merchantName);

    logger.info('📚 Learning merchant category', {
      userId,
      merchant: normalized,
      category,
    });

    // Check if mapping already exists
    const existing = await storage.getMerchantCategory(userId, normalized);

    if (existing) {
      // Update existing mapping
      await storage.updateMerchantCategory(existing.id, {
        categoryName: category,
      });
      
      // Increment usage
      await storage.incrementMerchantUsage(existing.id);
      
      logger.info('✅ Updated merchant category mapping', {
        merchantCategoryId: existing.id,
        merchant: normalized,
        newCategory: category,
      });
    } else {
      // Create new mapping
      await storage.createMerchantCategory({
        userId,
        merchantName: normalized,
        merchantNameOriginal: merchantName,
        categoryName: category,
      });
      
      logger.info('✅ Created new merchant category mapping', {
        merchant: normalized,
        category,
      });
    }

  } catch (error) {
    logger.error('❌ Error learning merchant category', {
      userId,
      merchantName,
      category,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * Find similar transactions by merchant name
 * Used for the "apply to similar transactions" feature
 */
export async function findSimilarTransactions(
  userId: number,
  merchantName: string,
  excludeTransactionId?: number
): Promise<number[]> {
  try {
    const normalized = normalizeMerchantName(merchantName);

    logger.info('🔍 Finding similar transactions', {
      userId,
      merchant: normalized,
    });

    // Get all user transactions
    const allTransactions = await storage.getDailyTransactions(userId);

    // Filter by merchant name
    const similar = allTransactions.filter(t => {
      if (excludeTransactionId && t.id === excludeTransactionId) {
        return false;
      }
      
      if (!t.merchantName) {
        return false;
      }
      
      const normalizedTxMerchant = normalizeMerchantName(t.merchantName);
      return normalizedTxMerchant === normalized;
    });

    const similarIds = similar.map(t => t.id);

    logger.info('✅ Found similar transactions', {
      userId,
      merchant: normalized,
      count: similarIds.length,
    });

    return similarIds;

  } catch (error) {
    logger.error('❌ Error finding similar transactions', {
      userId,
      merchantName,
      error: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
}
