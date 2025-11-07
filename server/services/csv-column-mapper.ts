import Anthropic from '@anthropic-ai/sdk';
import { logger } from '../logger.js';

export interface ColumnMapping {
  dateColumn: string;
  descriptionColumn: string;
  amountColumn?: string;      // если одна колонка
  debitColumn?: string;        // если раздельно
  creditColumn?: string;       // если раздельно
  balanceColumn?: string;
  currency: 'USD' | 'IDR' | 'RUB' | 'EUR';
  dateFormat: string;
  numberFormat: 'US' | 'EU';   // US: 1,000.00  EU: 1.000,00
}

export async function analyzeCSVStructure(
  apiKey: string,
  headers: string[],
  sampleRows: string[][]
): Promise<ColumnMapping> {
  
  logger.info('🤖 Starting AI CSV structure analysis', {
    headers,
    sampleRowCount: sampleRows.length
  });
  
  const anthropic = new Anthropic({ apiKey });
  
  const prompt = `Ты эксперт по банковским выпискам. Проанализируй CSV файл и определи структуру колонок.

HEADERS:
${headers.join(' | ')}

ПРИМЕРЫ СТРОК:
${sampleRows.map((row, idx) => 
  `Row ${idx + 1}: ${row.join(' | ')}` 
).join('\n')}

ЗАДАНИЕ:
1. Определи какая колонка содержит:
   - Дату транзакции
   - Описание/название
   - Сумму (если одна колонка)
   - Расходы (debit) - если раздельно
   - Доходы (credit) - если раздельно
   - Баланс (необязательно)

2. Определи валюту по:
   - Названиям колонок
   - Суммам (IDR обычно большие: 35.000, USD маленькие: 35.00)
   - Контексту описаний

3. Определи формат чисел:
   - US format: 1,000.00 (запятая = разделитель тысяч, точка = десятичные)
   - EU format: 1.000,00 (точка = разделитель тысяч, запятая = десятичные)

4. Определи формат даты:
   - DD/MM/YYYY (01/09/2025)
   - MM/DD/YYYY (09/01/2025)
   - YYYY-MM-DD (2025-09-01)

ВЕРНИ СТРОГО JSON (без комментариев):
{
  "dateColumn": "точное имя колонки из headers",
  "descriptionColumn": "точное имя колонки из headers",
  "debitColumn": "точное имя колонки (если есть отдельная для расходов)",
  "creditColumn": "точное имя колонки (если есть отдельная для доходов)",
  "amountColumn": "точное имя колонки (если debit/credit в одной колонке)",
  "balanceColumn": "точное имя колонки с балансом (опционально)",
  "currency": "USD|IDR|RUB|EUR",
  "dateFormat": "DD/MM/YYYY|MM/DD/YYYY|YYYY-MM-DD",
  "numberFormat": "US|EU"
}

НЕ ДОБАВЛЯЙ КОММЕНТАРИИ, ТОЛЬКО ЧИСТЫЙ JSON!`;

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }]
    });
    
    const text = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '';
    
    logger.info('AI response received', { text });
    
    // Parse JSON from response (robust approach)
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    
    if (firstBrace === -1 || lastBrace === -1) {
      throw new Error('AI failed to return valid JSON structure - no braces found');
    }
    
    const jsonStr = text.substring(firstBrace, lastBrace + 1);
    const mapping: ColumnMapping = JSON.parse(jsonStr);
    
    // Validate required fields
    if (!mapping.dateColumn || !mapping.descriptionColumn) {
      throw new Error('Missing required columns (date or description) in AI response');
    }
    
    if (!mapping.amountColumn && (!mapping.debitColumn || !mapping.creditColumn)) {
      throw new Error('Missing amount columns in AI response');
    }
    
    if (!mapping.currency || !mapping.dateFormat || !mapping.numberFormat) {
      throw new Error('Missing format information in AI response');
    }
    
    logger.info('✅ CSV structure analyzed successfully', mapping);
    
    return mapping;
    
  } catch (error: any) {
    logger.error('❌ Failed to analyze CSV structure', {
      message: error.message,
      stack: error.stack
    });
    throw new Error(`CSV structure analysis failed: ${error.message}`);
  }
}
