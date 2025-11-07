/**
 * Bank Statements Routes
 * Handles: statement uploads, OCR processing, AI parsing
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { requireAuth, requireAuthWithPartner } from '../middleware/auth.middleware.js';
import { logger } from '../logger.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs/promises';
import fss from 'fs';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { analyzeCSVStructure } from '../services/csv-column-mapper.js';
import { parseAmount, parseDate } from '../utils/number-parser.js';
import { getExchangeRate, convertToUSD } from '../utils/exchange-rates.js';

const router = Router();

// Ensure upload directory exists
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const STATEMENTS_DIR = path.join(UPLOAD_DIR, 'statements');
if (!fss.existsSync(STATEMENTS_DIR)) {
  fss.mkdirSync(STATEMENTS_DIR, { recursive: true });
}

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, STATEMENTS_DIR);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, 'statement-' + uniqueSuffix + path.extname(file.originalname));
    }
  }),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'text/csv', 'image/png', 'image/jpeg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, CSV, and images are allowed.'));
    }
  }
});

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/statements
 * Get all statements for user
 */
router.get('/', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const statements = await repositories.statements.findByUser(userId);
  
  res.json({ data: statements });
}));

/**
 * GET /api/statements/:id
 * Get single statement with details
 */
router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  
  const statement = await repositories.statements.findById(id);
  
  if (!statement) {
    return res.status(404).json({
      error: 'Statement not found',
      message: 'Выписка не найдена'
    });
  }

  // Security: Check ownership
  if (statement.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  res.json(statement);
}));

/**
 * POST /api/statements/upload
 * Upload bank statement file (PDF/CSV/Image)
 */
router.post('/upload', 
  requireAuthWithPartner, 
  upload.single('statement'),
  asyncHandler(async (req, res) => {
    const userId = req.session.userId!;
    const partner = (req as any).partner;
    
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Файл не загружен'
      });
    }

    const file = req.file;
    const { bankName, accountNumber, period } = req.body;

    // Store file metadata
    const statement = await repositories.statements.create({
      userId,
      partnerId: partner.id,
      fileName: file.originalname,
      filePath: file.path, // Add file path
      fileType: file.mimetype,
      fileSize: file.size,
      status: 'uploaded',
      bankName: bankName || null,
      accountNumber: accountNumber || null,
      statementPeriod: period || null
    } as any);

    logger.info('Bank statement uploaded', {
      userId,
      statementId: statement.id,
      fileName: file.originalname,
      fileType: file.mimetype
    });

    res.status(201).json({
      statement,
      message: 'Файл успешно загружен. Нажмите "Анализ" для обработки.'
    });
  })
);

/**
 * POST /api/statements/:id/process
 * Process statement with OCR/AI
 */
router.post('/:id/process', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const statement = await repositories.statements.findById(id);
  if (!statement) {
    return res.status(404).json({ error: 'Statement not found' });
  }

  if (statement.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (statement.status === 'processing') {
    return res.status(409).json({
      error: 'Already processing',
      message: 'Выписка уже обрабатывается'
    });
  }

  // Update status to processing
  await repositories.statements.updateStatus(id, 'processing');

  try {
    // Check if CSV file
    if (statement.fileType !== 'text/csv') {
      throw new Error('Only CSV files are currently supported for AI analysis');
    }
    
    // Read CSV file
    const content = await fs.readFile(statement.filePath, 'utf-8');
    
    // Parse CSV to get headers and sample rows
    const lines = content.trim().split('\n').filter(l => l.trim());
    if (lines.length < 2) {
      throw new Error('CSV file is empty or has no data rows');
    }
    
    // Get headers
    const headerLine = lines[0];
    const headers = headerLine.split(',').map(h => h.trim().replace(/"/g, ''));
    
    // Get first 3 sample rows for AI analysis
    const sampleRows = lines.slice(1, 4).map(line => 
      line.split(',').map(cell => cell.trim().replace(/"/g, ''))
    );
    
    logger.info('🤖 Starting AI CSV analysis', {
      statementId: id,
      headers,
      sampleRowCount: sampleRows.length
    });
    
    // AI ANALYSIS: Determine column structure
    // Use BYOK system: checks user key → service key → env key
    const { resolveApiKey } = await import('../utils/api-key-resolver.js');
    const apiKey = await resolveApiKey(userId, 'anthropic');
    
    if (!apiKey) {
      throw new Error('NO_API_KEY: Please add your Anthropic API key in Settings or .env file');
    }
    
    const mapping = await analyzeCSVStructure(apiKey, headers, sampleRows);
    
    logger.info('✅ AI determined CSV structure', {
      currency: mapping.currency,
      numberFormat: mapping.numberFormat,
      dateFormat: mapping.dateFormat,
      debitColumn: mapping.debitColumn,
      creditColumn: mapping.creditColumn,
      amountColumn: mapping.amountColumn,
      dateColumn: mapping.dateColumn,
      descriptionColumn: mapping.descriptionColumn
    });
    
    // Parse full CSV with proper column mapping
    const records = parse(content, {
      columns: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true
    }) as Record<string, string>[];
    
    logger.info(`📊 Parsing ${records.length} records with AI-detected mapping`);
    
    const transactions = [];
    
    for (let i = 0; i < records.length; i++) {
      const record = records[i] as Record<string, string>;
      
      try {
        // Extract values using AI-detected column names
        const dateStr = record[mapping.dateColumn];
        const description = record[mapping.descriptionColumn];
        
        if (!dateStr || !description) continue;
        
        // Parse amount based on debit/credit or single amount column
        let amount = 0;
        let type: 'income' | 'expense' = 'expense';
        
        if (mapping.debitColumn && mapping.creditColumn) {
          const debitValue = record[mapping.debitColumn] || '0';
          const creditValue = record[mapping.creditColumn] || '0';
          
          const debit = parseAmount(debitValue, mapping.numberFormat);
          const credit = parseAmount(creditValue, mapping.numberFormat);
          
          // Debit can be negative (e.g., "-3.000,00") for expenses!
          if (debit !== 0) {
            amount = Math.abs(debit);
            type = 'expense';
          } else if (credit > 0) {
            amount = credit;
            type = 'income';
          } else {
            continue; // Skip zero transactions
          }
        } else if (mapping.amountColumn) {
          const amountValue = record[mapping.amountColumn] || '0';
          amount = parseAmount(amountValue, mapping.numberFormat);
          type = amount < 0 ? 'expense' : 'income';
          amount = Math.abs(amount);
        } else {
          continue;
        }
        
        // Convert to USD
        const exchangeRate = await getExchangeRate(mapping.currency);
        const amountUSD = await convertToUSD(amount, mapping.currency);
        
        // Extract merchant name (simple version for now)
        const merchantName = description.substring(0, 50).trim();
        
        // Parse date
        const parsedDateStr = parseDate(dateStr, mapping.dateFormat);
        
        transactions.push({
          date: parsedDateStr,
          description,
          merchantName,
          amount: amountUSD,
          originalAmount: amount,
          originalCurrency: mapping.currency,
          exchangeRate,
          currency: 'USD',
          type,
          confidence: 0.9,
          suggestedCategory: 'other'
        });
      } catch (err) {
        logger.warn(`Failed to parse record ${i}`, { error: err });
        continue;
      }
    }
    
    logger.info(`✅ Parsed ${transactions.length} transactions successfully`);
    
    // Map for API response
    const transactionsWithCategories = transactions.map((tx, index) => ({
      id: `temp-${index}`,
      date: tx.date,
      description: tx.description,
      merchantName: tx.merchantName,
      amount: tx.amount,
      currency: tx.currency,
      originalAmount: tx.originalAmount || tx.amount,
      originalCurrency: tx.originalCurrency || tx.currency,
      type: tx.type,
      suggestedCategory: tx.suggestedCategory || 'other',
      confidence: tx.confidence,
      rawDetails: undefined
    }));
    
    // Save parsed data AND mapping to statement for later import
    await repositories.statements.update(id, {
      parsedData: JSON.stringify({
        transactions: transactionsWithCategories,
        mapping: mapping
      }),
      status: 'analyzed',
      parsedTransactionsCount: transactionsWithCategories.length
    } as any);
    
    logger.info('✅ Statement analyzed with AI column mapping', {
      statementId: id,
      transactionCount: transactionsWithCategories.length,
      currency: mapping.currency,
      format: mapping.numberFormat
    });
    
    res.json({
      success: true,
      statement: {
        ...statement,
        status: 'analyzed'
      },
      transactions: transactionsWithCategories,
      mapping: mapping, // ← Send mapping to frontend for preview!
      metadata: {
        totalTransactions: transactionsWithCategories.length,
        aiModel: 'claude-sonnet-4-20250514',
        confidence: 0.9,
        currency: mapping.currency,
        numberFormat: mapping.numberFormat
      },
      message: `🤖 AI обнаружил ${transactionsWithCategories.length} транзакций (${mapping.currency})`
    });
  } catch (error) {
    await repositories.statements.markFailed(id, error instanceof Error ? error.message : 'Processing failed');
    
    logger.error('Statement processing failed', error as Error, {
      userId,
      statementId: id
    });

    throw error;
  }
}));

/**
 * GET /api/statements/:id/transactions
 * Get transactions extracted from statement
 */
router.get('/:id/transactions', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const statement = await repositories.statements.findById(id);
  if (!statement) {
    return res.status(404).json({ error: 'Statement not found' });
  }

  if (statement.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (statement.status !== 'processed') {
    return res.status(400).json({
      error: 'Statement not processed',
      message: 'Выписка ещё не обработана. Используйте /process сначала.'
    });
  }

  // Parse processed data
  const statementAny: any = statement;
  const processedData = statementAny.processedData 
    ? JSON.parse(statementAny.processedData as string)
    : { transactions: [] };

  res.json({
    statementId: id,
    transactions: processedData.transactions || []
  });
}));

/**
 * POST /api/statements/:id/import
 * Import analyzed transactions with user-selected categories
 */
router.post('/:id/import', requireAuthWithPartner, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;
  const partner = (req as any).partner;
  const { transactions: transactionsToImport, rules } = req.body;

  // Check ownership
  const statement = await repositories.statements.findById(id);
  if (!statement) {
    return res.status(404).json({ error: 'Statement not found' });
  }

  if (statement.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (statement.status !== 'analyzed') {
    return res.status(400).json({
      error: 'Statement not analyzed',
      message: 'Сначала выполните анализ выписки'
    });
  }

  try {
    // Create transactions
    let createdCount = 0;
    for (const tx of transactionsToImport) {
      await repositories.transactions.create({
        userId,
        partnerId: partner.id,
        date: new Date(tx.date),
        description: tx.description,
        merchantName: tx.merchantName,
        amount: tx.amount,
        currency: tx.currency,
        type: tx.type,
        category: tx.category,
        source: 'statement_upload',
        statementUploadId: id
      } as any);
      createdCount++;
    }

    // Save categorization rules (if provided)
    if (rules && rules.length > 0) {
      for (const rule of rules) {
        // TODO: Save to categorization_rules table
        // For now, just log
        logger.info('Categorization rule to save', {
          userId,
          merchantPattern: rule.merchantPattern,
          category: rule.category
        });
      }
    }

    // Update statement status
    await repositories.statements.updateStatus(id, 'completed');

    logger.info('Statement imported', {
      statementId: id,
      transactionCount: createdCount,
      rulesCount: rules?.length || 0
    });

    res.json({
      success: true,
      imported: createdCount,
      message: `Импортировано ${createdCount} транзакций`
    });
  } catch (error) {
    logger.error('Statement import failed', error as Error);
    res.status(500).json({
      error: 'Import failed',
      message: 'Ошибка импорта транзакций'
    });
  }
}));

/**
 * DELETE /api/statements/:id
 * Delete statement
 */
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  const userId = req.session.userId!;

  // Check ownership
  const statement = await repositories.statements.findById(id);
  if (!statement) {
    return res.status(404).json({ error: 'Statement not found' });
  }

  if (statement.userId !== userId) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await repositories.statements.delete(id);

  logger.info('Bank statement deleted', {
    userId,
    statementId: id
  });

  res.json({
    message: 'Выписка удалена'
  });
}));

export default router;
