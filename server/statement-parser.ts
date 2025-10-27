import Anthropic from '@anthropic-ai/sdk';
import { logger } from './logger';
import fs from 'fs/promises';
import path from 'path';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ParsedTransaction {
  date: Date;
  description: string;
  merchantName: string;
  amount: number;
  currency: string;
  type: 'income' | 'expense';
  suggestedCategory?: string;
  confidence: number;
  rawDetails?: {
    reference?: string;
    balance?: number;
    location?: string;
  };
}

export interface StatementParsingResult {
  bankName?: string;
  statementPeriod?: string;
  accountNumber?: string;
  transactions: ParsedTransaction[];
  metadata: {
    totalTransactions: number;
    aiModel: string;
    confidence: number;
    processingTimeMs: number;
  };
}

/**
 * Simple CSV parser without AI (fallback)
 */
async function parseSimpleCSV(content: string, startTime: number): Promise<StatementParsingResult> {
  const lines = content.trim().split('\n');
  const headers = lines[0].toLowerCase().split(',').map(h => h.trim());
  
  const dateIdx = headers.findIndex(h => h.includes('date'));
  const descIdx = headers.findIndex(h => h.includes('description') || h.includes('desc'));
  const amountIdx = headers.findIndex(h => h.includes('amount'));
  const currencyIdx = headers.findIndex(h => h.includes('currency') || h.includes('curr'));
  
  const transactions: ParsedTransaction[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());
    if (values.length < 2) continue;
    
    const dateStr = dateIdx >= 0 ? values[dateIdx] : values[0];
    const description = descIdx >= 0 ? values[descIdx] : values[1];
    const amountStr = amountIdx >= 0 ? values[amountIdx] : values[2];
    const currency = currencyIdx >= 0 ? values[currencyIdx] : 'USD';
    
    const amount = parseFloat(amountStr);
    if (isNaN(amount)) continue;
    
    transactions.push({
      date: new Date(dateStr),
      description,
      merchantName: description,
      amount: Math.abs(amount),
      currency,
      type: amount < 0 ? 'expense' : 'income',
      confidence: 0.8,
    });
  }
  
  return {
    transactions,
    metadata: {
      totalTransactions: transactions.length,
      aiModel: 'simple-csv-parser',
      confidence: 0.8,
      processingTimeMs: Date.now() - startTime,
    },
  };
}

/**
 * Parse bank statement file using AI
 * Supports PDF, CSV, and text files
 */
export async function parseBankStatement(
  filePath: string,
  fileType: string,
  fileName: string
): Promise<StatementParsingResult> {
  const startTime = Date.now();
  
  try {
    logger.info('🤖 Starting bank statement parsing', { 
      fileName, 
      fileType 
    });
    
    // Read file content
    let fileContent: string;
    const fileBuffer = await fs.readFile(filePath);
    
    // For text-based files, read as string
    if (fileType === 'text/csv' || fileType === 'text/plain') {
      fileContent = fileBuffer.toString('utf-8');
      
      // Try simple CSV parsing first (fallback when API key is missing/invalid)
      if (!process.env.ANTHROPIC_API_KEY || fileType === 'text/csv') {
        logger.info('Using simple CSV parser (no AI)');
        return await parseSimpleCSV(fileContent, startTime);
      }
    } else {
      // For binary files like PDF, we'll use base64
      fileContent = fileBuffer.toString('base64');
    }
    
    // Determine if we need to use PDF parsing or text parsing
    const isPDF = fileType === 'application/pdf';
    
    let messages: Anthropic.MessageParam[];
    
    if (isPDF) {
      // For PDF files, use Claude's PDF parsing capabilities
      messages = [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: fileContent,
              },
            },
            {
              type: 'text',
              text: await getBankStatementPrompt(fileName),
            },
          ],
        },
      ];
    } else {
      // For CSV and text files, use text-based parsing
      messages = [
        {
          role: 'user',
          content: await getBankStatementPrompt(fileName, fileContent),
        },
      ];
    }
    
    const message = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 4096,
      messages,
    });
    
    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    
    logger.debug('AI response received', { 
      responseLength: responseText.length 
    });
    
    // Parse JSON response
    const parsed = JSON.parse(responseText);
    
    // Validate response
    if (!parsed.transactions || !Array.isArray(parsed.transactions)) {
      throw new Error('Invalid AI response: missing transactions array');
    }
    
    // Process transactions
    const transactions: ParsedTransaction[] = parsed.transactions.map((t: any) => ({
      date: new Date(t.date),
      description: t.description || t.merchantName,
      merchantName: t.merchantName,
      amount: parseFloat(t.amount),
      currency: t.currency || 'USD',
      type: t.type === 'income' ? 'income' : 'expense',
      suggestedCategory: t.suggestedCategory,
      confidence: t.confidence || 50,
      rawDetails: {
        reference: t.rawDetails?.reference,
        balance: t.rawDetails?.balance ? parseFloat(t.rawDetails.balance) : undefined,
        location: t.rawDetails?.location,
      },
    }));
    
    const processingTimeMs = Date.now() - startTime;
    
    const result: StatementParsingResult = {
      bankName: parsed.bankName,
      statementPeriod: parsed.statementPeriod,
      accountNumber: parsed.accountNumber,
      transactions,
      metadata: {
        totalTransactions: transactions.length,
        aiModel: 'claude-3-5-sonnet-20241022',
        confidence: parsed.overallConfidence || 70,
        processingTimeMs,
      },
    };
    
    logger.info('✅ Successfully parsed bank statement', {
      bankName: result.bankName,
      period: result.statementPeriod,
      transactionCount: result.transactions.length,
      processingTimeMs,
    });
    
    return result;
    
  } catch (error) {
    logger.error('❌ Error parsing bank statement', 
      error instanceof Error ? error : new Error(String(error)),
      { fileName }
    );
    throw error;
  }
}

/**
 * Generate prompt for bank statement parsing
 */
async function getBankStatementPrompt(
  fileName: string,
  fileContent?: string
): Promise<string> {
  const basePrompt = `You are parsing a bank statement file.

FILE NAME: ${fileName}

${fileContent ? `FILE CONTENT:\n${fileContent.substring(0, 10000)}` : ''}

Extract all transaction information from this bank statement and return a structured JSON response.

INSTRUCTIONS:
1. Identify the bank name (if visible)
2. Extract the statement period (e.g., "January 2025")
3. Extract account number (if visible, partially masked for security)
4. Parse ALL transactions with the following details:
   - Date (convert to ISO 8601 format)
   - Description (original transaction description)
   - Merchant name (cleaned up business/merchant name)
   - Amount (numerical value, always positive)
   - Type ("income" or "expense")
   - Currency (USD, IDR, RUB, etc.)
   - Suggested category (Food & Dining, Shopping, Transportation, Bills & Utilities, Healthcare, Entertainment, Travel, etc.)
   - Confidence (0-100, how confident you are in this transaction parsing)

5. For each transaction, optionally include raw details:
   - Reference number
   - Running balance (if shown)
   - Location

IMPORTANT NOTES:
- Amount should always be positive; use "type" to indicate income vs expense
- For ATM withdrawals, use "ATM Withdrawal" as merchant name
- For transfers, use "Transfer to/from [Name]" as merchant name
- For card payments, extract the merchant name from the description
- Categories should be clear and user-friendly
- If you're uncertain about a field, set confidence lower

Return ONLY a valid JSON object with this exact structure:
{
  "bankName": "string or null",
  "statementPeriod": "string or null",
  "accountNumber": "string or null (partially masked)",
  "transactions": [
    {
      "date": "ISO 8601 date string",
      "description": "string",
      "merchantName": "string",
      "amount": number (always positive),
      "currency": "string",
      "type": "income" or "expense",
      "suggestedCategory": "string",
      "confidence": number (0-100),
      "rawDetails": {
        "reference": "string or null",
        "balance": number or null,
        "location": "string or null"
      }
    }
  ],
  "overallConfidence": number (0-100, average confidence for the entire parsing)
}

If this file is NOT a valid bank statement, return:
{
  "error": "not_a_statement",
  "reason": "brief explanation"
}`;

  return basePrompt;
}

/**
 * Check for duplicate transactions
 * Returns true if a similar transaction exists
 */
export function isDuplicateTransaction(
  newTransaction: ParsedTransaction,
  existingTransactions: Array<{ date: string; amount: string; description: string }>
): boolean {
  return existingTransactions.some(existing => {
    const sameDate = existing.date === newTransaction.date.toISOString().split('T')[0];
    const sameAmount = Math.abs(parseFloat(existing.amount) - newTransaction.amount) < 0.01;
    const similarDescription = 
      existing.description.toLowerCase().includes(newTransaction.merchantName.toLowerCase()) ||
      newTransaction.merchantName.toLowerCase().includes(existing.description.toLowerCase());
    
    return sameDate && sameAmount && similarDescription;
  });
}
