import Anthropic from '@anthropic-ai/sdk';
import { logger } from './logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ParsedMaybankTransaction {
  merchantName: string;
  amount: number;
  currency: string;
  date: Date;
  type: 'debit_card' | 'qr_payment';
  suggestedCategory?: string;
  confidence: number;
  rawDetails: {
    cardType?: string;
    location?: string;
    transactionId?: string;
  };
}

/**
 * Parse Maybank email using AI
 * 
 * Example Debit Card email:
 * Subject: Maybank Notifikasi Transaksi
 * From: Maybank_Notification_Trx@maybank.co.id
 * Body contains:
 * - Merchant name (e.g., "YASA SEGARA BENGIAT RE")
 * - Amount in IDR (e.g., "IDR 145,000.00")
 * - Card ending (e.g., "ending 1234")
 * - Date and time
 * 
 * Example QR Payment email:
 * Subject: Maybank QRIS Transaction
 * From: m2uAdvisor@maybank.co.id
 * Body contains:
 * - Merchant name
 * - Amount in IDR
 * - Transaction type (QR)
 */
export async function parseMaybankEmail(
  emailSubject: string,
  emailBody: string,
  emailSnippet: string
): Promise<ParsedMaybankTransaction | null> {
  try {
    logger.info('🤖 Parsing Maybank email with AI', { subject: emailSubject });
    
    const prompt = `You are parsing a bank transaction notification email from Maybank Indonesia.

EMAIL SUBJECT: ${emailSubject}

EMAIL BODY:
${emailBody}

EMAIL SNIPPET:
${emailSnippet}

Extract the following information:
1. Merchant name (the store/business name in Indonesian)
2. Amount (numerical value)
3. Currency (usually IDR)
4. Transaction date and time
5. Transaction type (debit_card or qr_payment)
6. Suggested spending category (e.g., "Food & Dining", "Shopping", "Transportation", "Entertainment", etc.)
7. Confidence level (0-100) - how confident are you in this parsing?

Additional details if available:
- Card type or last 4 digits
- Location
- Transaction ID

Return ONLY a valid JSON object with this exact structure:
{
  "merchantName": "string",
  "amount": number,
  "currency": "string",
  "date": "ISO 8601 date string",
  "type": "debit_card" or "qr_payment",
  "suggestedCategory": "string",
  "confidence": number (0-100),
  "rawDetails": {
    "cardType": "string or null",
    "location": "string or null",
    "transactionId": "string or null"
  }
}

If this is NOT a valid transaction email (e.g., it's a promotional email, account statement, or other type), return:
{
  "error": "not_a_transaction",
  "reason": "brief explanation"
}`;

    const message = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    });
    
    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    
    logger.debug('AI response received', { responseText });
    
    // Parse JSON response
    const parsed = JSON.parse(responseText);
    
    // Check if it's an error response
    if (parsed.error === 'not_a_transaction') {
      logger.info('⚠️ Email is not a transaction notification', { reason: parsed.reason });
      return null;
    }
    
    // Validate required fields
    if (!parsed.merchantName || !parsed.amount || !parsed.currency || !parsed.date) {
      logger.error('❌ Incomplete parsing result', { 
        parsedData: JSON.stringify(parsed) 
      });
      return null;
    }
    
    const result: ParsedMaybankTransaction = {
      merchantName: parsed.merchantName,
      amount: parseFloat(parsed.amount),
      currency: parsed.currency,
      date: new Date(parsed.date),
      type: parsed.type || 'debit_card',
      suggestedCategory: parsed.suggestedCategory || undefined,
      confidence: parsed.confidence || 50,
      rawDetails: {
        cardType: parsed.rawDetails?.cardType || undefined,
        location: parsed.rawDetails?.location || undefined,
        transactionId: parsed.rawDetails?.transactionId || undefined,
      },
    };
    
    logger.info('✅ Successfully parsed Maybank transaction', {
      merchant: result.merchantName,
      amount: result.amount,
      currency: result.currency,
      confidence: result.confidence,
    });
    
    return result;
    
  } catch (error) {
    logger.error('❌ Error parsing Maybank email with AI', { 
      error: error instanceof Error ? error.message : String(error) 
    });
    return null;
  }
}

/**
 * Normalize merchant name for consistent categorization
 * Removes extra spaces, converts to title case, etc.
 */
export function normalizeMerchantName(name: string): string {
  // Remove extra spaces
  let normalized = name.trim().replace(/\s+/g, ' ');
  
  // Convert to title case for consistency
  normalized = normalized
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  
  return normalized;
}
