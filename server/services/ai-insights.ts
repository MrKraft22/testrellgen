/**
 * AI Insights Service
 * Generates personalized financial insights using Claude API
 */

import Anthropic from '@anthropic-ai/sdk';
import { resolveApiKey } from '../utils/api-key-resolver.js';
import type { FinancialHealth } from './financial-analyzer.js';
import { logger } from '../logger.js';

export interface AIInsights {
  summary: string;
  keyInsights: string[];
  recommendations: string[];
  warnings: string[];
}

export async function generateAIInsights(
  userId: number,
  financialHealth: FinancialHealth
): Promise<AIInsights> {
  // 1. Get API key
  const apiKey = await resolveApiKey(userId, 'anthropic');
  
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }
  
  // 2. Create client
  const anthropic = new Anthropic({ apiKey });
  
  // 3. Build prompt
  const prompt = buildAnalysisPrompt(financialHealth);
  
  // 4. Call Claude
  try {
    const response = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    });
    
    const text = response.content[0].type === 'text'
      ? response.content[0].text
      : '';
    
    logger.info('AI insights generated', { userId, responseLength: text.length });
    
    return parseAIResponse(text);
  } catch (error: any) {
    logger.error('AI Insights generation failed', error, { userId });
    
    if (error.status === 401 || error.message?.includes('authentication')) {
      throw new Error('INVALID_API_KEY');
    }
    
    throw error;
  }
}

function buildAnalysisPrompt(health: FinancialHealth): string {
  return `Ты финансовый консультант. Проанализируй финансовое состояние пользователя и дай конкретные советы.

ОСНОВНЫЕ ДАННЫЕ:
- Ежемесячный доход: $${health.monthlyIncome.toFixed(0)}
- Ежемесячные расходы: $${health.monthlyExpenses.toFixed(0)}
- Burn Rate: $${health.burnRate.toFixed(0)} (${health.burnRate > 0 ? 'откладывает деньги ✅' : 'тратит больше чем зарабатывает ⚠️'})
- Savings Rate: ${health.savingsRate.toFixed(1)}%
${health.daysUntilBroke ? `- ⚠️ КРИТИЧНО: Дней до нуля баланса: ${health.daysUntilBroke}` : ''}
- Прогноз баланса через месяц: $${health.projectedBalance.toFixed(0)}

ТОП-5 КАТЕГОРИЙ РАСХОДОВ:
${health.topExpenseCategories.map(c =>
  `- ${c.category}: $${c.amount.toFixed(0)} (${c.percentage.toFixed(1)}%)`
).join('\n')}

ПРОГНОЗ НА СЛЕДУЮЩИЙ МЕСЯЦ:
- Ожидаемые расходы: $${health.predictions.nextMonthExpenses.toFixed(0)}
- Тренд: ${health.predictions.trend === 'increasing' ? '📈 Расходы растут' : health.predictions.trend === 'decreasing' ? '📉 Расходы снижаются' : '➡️ Стабильно'}
${health.predictions.unusualCategories.length > 0 ? `
АНОМАЛИИ В КАТЕГОРИЯХ:
${health.predictions.unusualCategories.map(c =>
  `- ${c.category}: ${c.explanation}`
).join('\n')}
` : ''}

${health.goalsProgress.length > 0 ? `
ЦЕЛИ ПОЛЬЗОВАТЕЛЯ:
${health.goalsProgress.map(g => `
- ${g.goalName}: $${g.currentAmount.toFixed(0)}/$${g.targetAmount.toFixed(0)} (${g.progress.toFixed(0)}%)
  ${g.onTrack ? '✓ На правильном пути - достигнет за ' + g.monthsRemaining + ' месяцев' : '⚠️ Отстаёт! Нужно откладывать $' + g.requiredMonthlySaving.toFixed(0) + '/месяц вместо текущих $' + ((health.monthlyIncome * health.savingsRate) / 100).toFixed(0)}
`).join('\n')}
` : ''}

${health.anomalies.length > 0 ? `
НЕОБЫЧНЫЕ ТРАТЫ (последние 30 дней):
${health.anomalies.map(a =>
  `- ${a.date}: $${a.amount.toFixed(0)} на ${a.category} - ${a.explanation}`
).join('\n')}
` : ''}

ЗАДАНИЕ:
1. Дай краткий вывод (1-2 предложения): живёт ли пользователь по средствам?
2. Выдели 3-5 ключевых инсайтов о его финансовом состоянии
3. Дай 3-5 конкретных и actionable рекомендаций
4. Укажи красные флаги (если есть серьёзные проблемы)

ОСОБЫЕ УКАЗАНИЯ:
- Учти прогноз на следующий месяц в своих рекомендациях
- Если цели недостижимы - дай конкретный план как их достичь
- Если есть аномалии - объясни что могло их вызвать
- Если burn rate отрицательный - это КРИТИЧНО, акцентируй внимание!

ФОРМАТ ОТВЕТА (строго JSON):
{
  "summary": "краткий вывод о финансовом здоровье",
  "keyInsights": ["инсайт 1", "инсайт 2", "инсайт 3"],
  "recommendations": ["совет 1 с конкретными цифрами", "совет 2", "совет 3"],
  "warnings": ["предупреждение 1 если есть проблемы", ...]
}

ТРЕБОВАНИЯ К ОТВЕТУ:
- Пиши по-русски, простым языком (как советует друг)
- Будь конкретным: называй цифры, категории, конкретные действия
- НЕ общие фразы типа "сократите расходы", А "сократите траты на рестораны с $800 до $500"
- Если ситуация хорошая - похвали! Если плохая - честно скажи
- Используй 1-2 эмодзи для эмоционального окраса (но не переборщи)

ВЕРНИ ТОЛЬКО ВАЛИДНЫЙ JSON, БЕЗ MARKDOWN, БЕЗ КОММЕНТАРИЕВ!`;
}

function parseAIResponse(text: string): AIInsights {
  try {
    // Try to find JSON in response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate structure
      if (parsed.summary && Array.isArray(parsed.keyInsights)) {
        return {
          summary: parsed.summary,
          keyInsights: parsed.keyInsights || [],
          recommendations: parsed.recommendations || [],
          warnings: parsed.warnings || []
        };
      }
    }
  } catch (e) {
    logger.error('Failed to parse AI response', e as Error);
  }
  
  // Fallback
  return {
    summary: 'Не удалось проанализировать данные. Проверьте правильность API ключа.',
    keyInsights: [],
    recommendations: [],
    warnings: []
  };
}
