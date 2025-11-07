import Anthropic from '@anthropic-ai/sdk';
import { logger } from './logger';
import fs from 'fs/promises';
import path from 'path';
import { parse } from 'csv-parse/sync';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ParsedTransaction {
  date: Date;
  description: string;
  merchantName?: string;
  amount: number;
  currency: string;
  originalAmount?: number;
  originalCurrency?: string;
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
function extractMerchantName(description: string): string {
  // Extract merchant from common patterns in Indonesian bank statements
  const patterns = [
    /OBLJ\s*-\s*(.+)$/i,           // OBLJ - MERCHANT NAME
    /PAY\s*-\s*(\w+)/i,            // PAY - GOPAY
    /IBS\s*TRX.*?([A-Z\s]+)$/i,   // IBS TRX...PLN AJ
    /TRF\s*KE\s*\d+\s*(.+)$/i,    // TRF KE 013 NAME
    /TRF\s*DR\s*(.+)$/i,           // TRF DR NAME
  ];
  
  for (const pattern of patterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  
  // Fallback: use first 30 chars
  return description.substring(0, 30).trim();
}

async function parseSimpleCSV(content: string, startTime: number): Promise<StatementParsingResult> {
  // Use proper CSV parser to handle multiline fields and quoted values
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    trim: true
  }) as Record<string, string>[];
  
  logger.info('CSV parsing started', {
    totalRecords: records.length,
    columns: records.length > 0 ? Object.keys(records[0] as object) : []
  });
  
  if (records.length === 0) {
    logger.warn('No records found in CSV');
    return {
      transactions: [],
      metadata: {
        totalTransactions: 0,
        aiModel: 'simple-csv-parser',
        confidence: 0,
        processingTimeMs: Date.now() - startTime,
      },
    };
  }
  
  // Find column names (case-insensitive)
  const firstRecord = records[0] as Record<string, string>;
  const columnNames = Object.keys(firstRecord).map(k => k.toLowerCase());
  
  const dateCol = Object.keys(firstRecord).find(k => k.toLowerCase().includes('date'));
  const descCol = Object.keys(firstRecord).find(k => k.toLowerCase().includes('description') || k.toLowerCase().includes('desc'));
  const debitCol = Object.keys(firstRecord).find(k => k.toLowerCase().includes('debit'));
  const creditCol = Object.keys(firstRecord).find(k => k.toLowerCase().includes('credit') && !k.toLowerCase().includes('balance'));
  
  logger.info('CSV column mapping', {
    dateCol,
    descCol,
    debitCol,
    creditCol
  });
  
  const transactions: ParsedTransaction[] = [];
  
  for (let i = 0; i < records.length; i++) {
    const record = records[i] as Record<string, string>;
    
    const dateStr = dateCol ? record[dateCol] : '';
    const description = descCol ? record[descCol] : '';
    
    if (!dateStr || !description) continue;
    
    // Support both single amount column and debit/credit columns
    let amount = 0;
    let type: 'income' | 'expense' = 'expense';
    
    if (debitCol && creditCol) {
      // Maybank-style: debit/credit columns
      // Format: "12.410.410,00" → remove dots (thousand sep) → replace comma with dot (decimal sep)
      const debitStr = (record[debitCol] || '0').toString().replace(/\./g, '').replace(',', '.');
      const creditStr = (record[creditCol] || '0').toString().replace(/\./g, '').replace(',', '.');
      const debitAmount = parseFloat(debitStr);
      const creditAmount = parseFloat(creditStr);
      
      // Check debit FIRST (expenses are more common in statements)
      if (!isNaN(debitAmount) && debitAmount !== 0) {
        amount = Math.abs(debitAmount);
        type = 'expense';
      } else if (!isNaN(creditAmount) && creditAmount > 0) {
        amount = creditAmount;
        type = 'income';
      } else {
        continue; // Skip if no valid amount
      }
    } else {
      // Traditional: single amount column
      const amountCol = Object.keys(record).find(k => k.toLowerCase().includes('amount'));
      if (!amountCol) continue;
      
      const amountStr = (record[amountCol] || '').toString().replace(/,/g, '');
      const parsedAmount = parseFloat(amountStr);
      if (isNaN(parsedAmount)) continue;
      amount = Math.abs(parsedAmount);
      type = parsedAmount < 0 ? 'expense' : 'income';
    }
    
    // Auto-detect currency from large amounts (likely IDR)
    let currency = 'USD';
    if (amount > 100000) {
      currency = 'IDR'; // Likely Indonesian Rupiah
    }
    
    // Parse date (support DD/MM/YYYY and other formats)
    let parsedDate: Date;
    try {
      const parts = dateStr.split('/');
      if (parts.length === 3 && parts[0].length <= 2) {
        // DD/MM/YYYY format
        parsedDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
      } else {
        parsedDate = new Date(dateStr);
      }
    } catch {
      parsedDate = new Date(dateStr);
    }
    
    const transaction = {
      date: parsedDate,
      description,
      merchantName: extractMerchantName(description),
      amount,
      currency,
      originalAmount: amount,
      originalCurrency: currency,
      type,
      confidence: 0.8,
    };
    
    transactions.push(transaction);
    logger.debug(`Parsed transaction ${i}:`, {
      description: transaction.description,
      amount: transaction.amount,
      type: transaction.type,
      currency: transaction.currency
    });
  }
  
  logger.info('CSV parsing completed', {
    totalParsed: transactions.length,
    expenses: transactions.filter(t => t.type === 'expense').length,
    income: transactions.filter(t => t.type === 'income').length
  });
  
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
      model: 'claude-sonnet-4-5',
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
      merchantName: t.merchantName || t.description,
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
        aiModel: 'claude-sonnet-4-5',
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
    const merchantName = newTransaction.merchantName || newTransaction.description;
    const similarDescription = 
      existing.description.toLowerCase().includes(merchantName.toLowerCase()) ||
      merchantName.toLowerCase().includes(existing.description.toLowerCase());
    
    return sameDate && sameAmount && similarDescription;
  });
}
