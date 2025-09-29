/**
 * Receipt OCR Service
 * Powered by Anthropic Claude Vision API for accurate receipt analysis
 * Extracts amount, description, merchant, and suggests categories from receipt images
 */

import Anthropic from '@anthropic-ai/sdk';
import { logger } from './logger';
import { storage } from './storage';
import fs from 'fs/promises';
import path from 'path';

// Receipt data structure extracted from OCR
export interface ReceiptData {
  amount: number;
  description: string;
  merchant?: string;
  date?: string;
  category?: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  rawText?: string;
  currency?: string;
}

// OCR analysis result
export interface OcrAnalysisResult {
  success: boolean;
  receiptData?: ReceiptData;
  error?: string;
  processingTime: number;
}

export class OcrService {
  private anthropic: Anthropic;
  private readonly uploadDir: string;

  constructor() {
    // Initialize Anthropic client with existing API key
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    });

    // Create uploads directory if it doesn't exist
    this.uploadDir = path.join(process.cwd(), 'uploads', 'receipts');
    this.ensureUploadDirectory();
  }

  private async ensureUploadDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
    } catch (error) {
      logger.error('Failed to create upload directory', error as Error);
    }
  }

  /**
   * Analyze receipt image using Anthropic Claude Vision
   */
  async analyzeReceipt(imageBuffer: Buffer, filename: string): Promise<OcrAnalysisResult> {
    const startTime = Date.now();

    try {
      // Save uploaded image for audit purposes
      const savedFilePath = await this.saveReceiptImage(imageBuffer, filename);

      // Convert image to base64 for Anthropic API
      const base64Image = imageBuffer.toString('base64');
      const mimeType = this.getMimeType(filename);

      // Prepare prompt for receipt analysis
      const analysisPrompt = `
Analyze this receipt image and extract the following information in JSON format:

{
  "amount": <total amount as number>,
  "description": "<brief description of purchase>",
  "merchant": "<store/merchant name>",
  "date": "<date in YYYY-MM-DD format if visible>",
  "category": "<suggested category: Food, Transport, Shopping, Entertainment, Health, Utilities, etc.>",
  "confidence": "<HIGH/MEDIUM/LOW based on text clarity>",
  "currency": "<currency code if visible, default to USD>",
  "rawText": "<all visible text from receipt>"
}

Rules:
- Extract the TOTAL amount (not individual item prices)
- If multiple totals exist, use the final total after tax
- For description, summarize the main purchase (e.g., "Grocery shopping", "Coffee and pastry", "Gas station fuel")
- Suggest the most appropriate category based on the merchant and items
- Set confidence HIGH only if text is very clear, MEDIUM if mostly readable, LOW if difficult to read
- If you cannot find the total amount, return null for amount
- Be concise but descriptive

Return only valid JSON, no additional text.
`;

      // Call Anthropic API with vision capability
      const response = await this.anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'text',
              text: analysisPrompt
            },
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mimeType as any,
                data: base64Image
              }
            }
          ]
        }]
      });

      // Parse Claude's response
      const analysisText = response.content[0].type === 'text' ? response.content[0].text : '';
      const receiptData = await this.parseClaudeResponse(analysisText);

      const processingTime = Date.now() - startTime;

      // Log successful analysis
      logger.info('Receipt OCR analysis completed', {
        filename,
        processingTime,
        confidence: receiptData.confidence,
        amount: receiptData.amount,
        merchant: receiptData.merchant
      });

      return {
        success: true,
        receiptData,
        processingTime
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      logger.error('Receipt OCR analysis failed', error as Error, {
        filename,
        processingTime
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown OCR error',
        processingTime
      };
    }
  }

  /**
   * Parse Claude's JSON response
   */
  private async parseClaudeResponse(responseText: string): Promise<ReceiptData> {
    try {
      // Clean response text (remove markdown formatting if any)
      const jsonText = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const parsed = JSON.parse(jsonText);

      // Validate and normalize data
      return {
        amount: parseFloat(parsed.amount) || 0,
        description: parsed.description || 'Receipt transaction',
        merchant: parsed.merchant || undefined,
        date: parsed.date || undefined,
        category: parsed.category || undefined,
        confidence: ['HIGH', 'MEDIUM', 'LOW'].includes(parsed.confidence) ? parsed.confidence : 'MEDIUM',
        rawText: parsed.rawText || undefined,
        currency: parsed.currency || 'USD'
      };
    } catch (parseError) {
      logger.warn('Failed to parse Claude OCR response', { parseError: parseError instanceof Error ? parseError.message : parseError, responseText });
      
      // Return fallback data
      return {
        amount: 0,
        description: 'Unable to parse receipt',
        confidence: 'LOW',
        currency: 'USD',
        rawText: responseText
      };
    }
  }

  /**
   * Save receipt image to disk for audit trail
   */
  private async saveReceiptImage(imageBuffer: Buffer, originalFilename: string): Promise<string> {
    try {
      // Generate unique filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const extension = path.extname(originalFilename);
      const filename = `receipt_${timestamp}${extension}`;
      const filePath = path.join(this.uploadDir, filename);

      await fs.writeFile(filePath, imageBuffer);
      
      logger.info('Receipt image saved', { filePath, originalFilename });
      return filePath;
    } catch (error) {
      logger.error('Failed to save receipt image', error as Error);
      throw error;
    }
  }

  /**
   * Get MIME type from filename
   */
  private getMimeType(filename: string): string {
    const extension = path.extname(filename).toLowerCase();
    
    switch (extension) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      case '.webp':
        return 'image/webp';
      case '.gif':
        return 'image/gif';
      default:
        return 'image/jpeg'; // Default fallback
    }
  }

  /**
   * Create transaction from receipt data
   */
  async createTransactionFromReceipt(
    receiptData: ReceiptData, 
    partnerId: number,
    userId: number
  ): Promise<any> {
    try {
      // Convert amount to negative (expense)
      const transactionAmount = -Math.abs(receiptData.amount);

      // Try to find matching category by name
      let categoryId: number | undefined;
      if (receiptData.category) {
        try {
          const categories = await storage.getCategories(partnerId);
          const matchingCategory = categories.find(cat => 
            cat.name.toLowerCase().includes(receiptData.category!.toLowerCase()) ||
            receiptData.category!.toLowerCase().includes(cat.name.toLowerCase())
          );
          categoryId = matchingCategory?.id;
        } catch (categoryError) {
          logger.warn('Failed to find matching category', categoryError as Error);
        }
      }

      // Prepare transaction data
      const transactionData = {
        type: 'expense',
        amount: transactionAmount,
        description: `🧾 ${this.formatReceiptDescription(receiptData)} (${receiptData.confidence})`,
        date: receiptData.date || new Date().toISOString().split('T')[0],
        partnerId,
        category: receiptData.category || null
      };

      // Create transaction
      const transaction = await storage.createDailyTransaction(transactionData);

      logger.info('Transaction created from receipt', {
        transactionId: transaction.id,
        partnerId,
        amount: transactionAmount,
        merchant: receiptData.merchant,
        confidence: receiptData.confidence
      });

      return transaction;
    } catch (error) {
      logger.error('Failed to create transaction from receipt', error as Error, {
        partnerId,
        receiptAmount: receiptData.amount
      });
      throw error;
    }
  }

  /**
   * Format receipt description for transaction
   */
  private formatReceiptDescription(receiptData: ReceiptData): string {
    if (receiptData.merchant && receiptData.description) {
      return `${receiptData.merchant}: ${receiptData.description}`;
    } else if (receiptData.merchant) {
      return receiptData.merchant;
    } else {
      return receiptData.description || 'Receipt transaction';
    }
  }

  /**
   * Get OCR statistics for monitoring
   */
  async getOcrStatistics(partnerId: number): Promise<{
    totalReceipts: number;
    successRate: number;
    averageConfidence: string;
    totalAmount: number;
  }> {
    try {
      // Get all OCR-generated transactions (identified by description containing "🧾")
      const transactions = await storage.getDailyTransactions(partnerId);
      const ocrTransactions = transactions.filter(t => 
        t.description && t.description.includes('🧾')
      );

      const totalReceipts = ocrTransactions.length;
      const totalAmount = ocrTransactions.reduce((sum, t) => sum + Math.abs(parseFloat(t.amount)), 0);
      
      // Extract confidence levels from description
      const confidenceLevels = ocrTransactions
        .map(t => {
          if (t.description?.includes('(HIGH)')) return 'HIGH';
          if (t.description?.includes('(MEDIUM)')) return 'MEDIUM';
          if (t.description?.includes('(LOW)')) return 'LOW';
          return 'MEDIUM';
        });

      const successRate = totalReceipts > 0 
        ? (confidenceLevels.filter(c => c === 'HIGH' || c === 'MEDIUM').length / totalReceipts) * 100
        : 0;

      const averageConfidence = confidenceLevels.length > 0
        ? confidenceLevels.reduce((acc, curr) => {
            const weights = { HIGH: 3, MEDIUM: 2, LOW: 1 };
            return acc + (weights[curr as keyof typeof weights] || 2);
          }, 0) / confidenceLevels.length > 2.5 ? 'HIGH' : 'MEDIUM'
        : 'MEDIUM';

      return {
        totalReceipts,
        successRate: Math.round(successRate),
        averageConfidence,
        totalAmount
      };
    } catch (error) {
      logger.error('Failed to get OCR statistics', error as Error);
      return {
        totalReceipts: 0,
        successRate: 0,
        averageConfidence: 'MEDIUM',
        totalAmount: 0
      };
    }
  }
}

// Export singleton instance
export const ocrService = new OcrService();