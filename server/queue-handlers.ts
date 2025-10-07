import { queue, SyncAdapter } from './queue.js';
import { logger } from './logger.js';

export const JOB_NAMES = {
  OCR_RECEIPT: 'ocr:receipt',
  AI_ANALYSIS: 'ai:analysis',
  SEND_NOTIFICATION: 'notification:send',
} as const;

export type JobName = typeof JOB_NAMES[keyof typeof JOB_NAMES];

export interface OCRReceiptJobData {
  userId: number;
  imageBase64: string;
  receiptId?: number;
}

export interface AIAnalysisJobData {
  userId: number;
  analysisType: 'spending' | 'savings';
  dateRange: {
    from: Date;
    to: Date;
  };
}

export interface NotificationJobData {
  userId: number;
  message: string;
  type: 'info' | 'warning' | 'critical';
}

async function handleOCRReceipt(data: OCRReceiptJobData): Promise<void> {
  logger.info('Processing OCR receipt job', { 
    userId: data.userId,
    hasImage: !!data.imageBase64 
  });
  
  // OCR processing logic would go here
  // For now, just log
  logger.debug('OCR receipt processing completed', { userId: data.userId });
}

async function handleAIAnalysis(data: AIAnalysisJobData): Promise<void> {
  logger.info('Processing AI analysis job', { 
    userId: data.userId,
    type: data.analysisType 
  });
  
  // AI analysis logic would go here
  // For now, just log
  logger.debug('AI analysis completed', { userId: data.userId });
}

async function handleNotification(data: NotificationJobData): Promise<void> {
  logger.info('Processing notification job', { 
    userId: data.userId,
    type: data.type 
  });
  
  // Notification logic would go here
  // For now, just log
  logger.debug('Notification sent', { userId: data.userId });
}

export function registerQueueHandlers(): void {
  if (queue instanceof SyncAdapter) {
    queue.registerHandler(JOB_NAMES.OCR_RECEIPT, handleOCRReceipt);
    queue.registerHandler(JOB_NAMES.AI_ANALYSIS, handleAIAnalysis);
    queue.registerHandler(JOB_NAMES.SEND_NOTIFICATION, handleNotification);
    
    logger.info('Queue handlers registered', {
      handlers: Object.values(JOB_NAMES)
    });
  }
}
