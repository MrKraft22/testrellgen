/**
 * AI Routes
 * Handles AI-powered financial analysis and Q&A
 */

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { analyzeFinancialHealth } from '../services/financial-analyzer.js';
import { generateAIInsights } from '../services/ai-insights.js';
import { resolveApiKey } from '../utils/api-key-resolver.js';
import Anthropic from '@anthropic-ai/sdk';
import { logger } from '../logger.js';

const router = Router();

/**
 * GET /api/ai/analysis
 * Get comprehensive financial analysis with AI insights
 */
router.get('/analysis', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId!;
    
    // 1. Calculate financial health
    const financialHealth = await analyzeFinancialHealth(userId);
    
    if (!financialHealth) {
      return res.json({
        error: 'INSUFFICIENT_DATA',
        message: 'Добавьте хотя бы 10 транзакций для анализа'
      });
    }
    
    // 2. Check for API key
    const hasApiKey = await resolveApiKey(userId, 'anthropic');
    
    if (!hasApiKey) {
      // Return only math, no AI
      return res.json({
        financialHealth,
        aiInsights: null,
        error: 'NO_API_KEY',
        message: 'Добавьте Anthropic API ключ в настройках для AI рекомендаций'
      });
    }
    
    // 3. Generate AI insights
    try {
      const aiInsights = await generateAIInsights(userId, financialHealth);
      
      res.json({
        financialHealth,
        aiInsights,
        generatedAt: new Date().toISOString()
      });
    } catch (error: any) {
      if (error.message === 'INVALID_API_KEY') {
        return res.json({
          financialHealth,
          aiInsights: null,
          error: 'INVALID_API_KEY',
          message: 'API ключ недействителен. Проверьте в настройках.'
        });
      }
      
      throw error;
    }
    
  } catch (error) {
    logger.error('AI Analysis failed', error as Error);
    res.status(500).json({
      error: 'ANALYSIS_FAILED',
      message: 'Не удалось выполнить анализ'
    });
  }
});

/**
 * POST /api/ai/ask
 * Ask AI about specific purchase decisions
 */
router.post('/ask', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId!;
    const { question, amount } = req.body;
    
    // Validate
    if (!question || typeof amount !== 'number') {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Укажите вопрос и сумму'
      });
    }
    
    // Get financial health
    const health = await analyzeFinancialHealth(userId);
    
    if (!health) {
      return res.status(400).json({
        error: 'INSUFFICIENT_DATA',
        message: 'Недостаточно данных для анализа'
      });
    }
    
    // Get API key
    const apiKey = await resolveApiKey(userId, 'anthropic');
    if (!apiKey) {
      return res.status(400).json({
        error: 'NO_API_KEY',
        message: 'Добавьте API ключ в настройках'
      });
    }
    
    // Ask Claude
    const anthropic = new Anthropic({ apiKey });
    
    const monthlySavings = (health.monthlyIncome * health.savingsRate) / 100;
    
    const prompt = `Ты финансовый советник. Пользователь спрашивает: "${question}"

ФИНАНСОВАЯ СИТУАЦИЯ:
- Текущий баланс: $${health.projectedBalance.toFixed(0)}
- Ежемесячный доход: $${health.monthlyIncome.toFixed(0)}
- Ежемесячные расходы: $${health.monthlyExpenses.toFixed(0)}
- Burn Rate: $${health.burnRate.toFixed(0)} (${health.burnRate > 0 ? 'откладывает' : 'тратит больше чем зарабатывает'})
- Сбережения в месяц: $${monthlySavings.toFixed(0)}
- Сумма покупки: $${amount}

${health.goalsProgress.length > 0 ? `
ЦЕЛИ:
${health.goalsProgress.map(g =>
  `- ${g.goalName}: осталось $${(g.targetAmount - g.currentAmount).toFixed(0)}`
).join('\n')}
` : ''}

ЗАДАНИЕ:
1. Может ли пользователь позволить эту покупку? (да/нет/с оговорками)
2. Как это повлияет на его финансы и цели?
3. Если не стоит покупать - предложи альтернативы

ФОРМАТ ОТВЕТА:
- Пиши по-русски
- Будь конкретным (с цифрами)
- 3-5 предложений
- Дай честный совет (как другу)

НЕ ВОЗВРАЩАЙ JSON, просто текст!`;
    
    const response = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }]
    });
    
    const answer = response.content[0].type === 'text'
      ? response.content[0].text
      : 'Не удалось получить ответ';
    
    logger.info('AI question answered', { userId, question, amount });
    
    res.json({ answer });
    
  } catch (error: any) {
    logger.error('Ask AI failed', error);
    
    if (error.status === 401 || error.message?.includes('authentication')) {
      return res.status(400).json({
        error: 'INVALID_API_KEY',
        message: 'API ключ недействителен'
      });
    }
    
    res.status(500).json({
      error: 'ASK_FAILED',
      message: 'Не удалось получить ответ от AI'
    });
  }
});

export default router;
