import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { NoApiKeyState } from '@/components/NoApiKeyState';
import { useLocation } from 'wouter';

export default function AIAnalysis() {
  const [, setLocation] = useLocation();
  const [askQuestion, setAskQuestion] = useState('');
  const [askAmount, setAskAmount] = useState('');
  
  // Fetch analysis
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['/api/ai/analysis'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/ai/analysis');
      return res.json();
    },
    retry: false
  });
  
  // Ask AI mutation
  const askMutation = useMutation({
    mutationFn: async (params: { question: string; amount: number }) => {
      const res = await apiRequest('POST', '/api/ai/ask', params);
      return res.json();
    }
  });
  
  // Loading
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Анализирую ваши финансы...</p>
        </div>
      </div>
    );
  }
  
  // Error: No API key
  if (data?.error === 'NO_API_KEY') {
    return (
      <div className="container mx-auto p-6">
        <NoApiKeyState 
          provider="anthropic"
          feature="AI Анализ"
          description="Получите персональные рекомендации по оптимизации расходов и достижению финансовых целей"
        />
      </div>
    );
  }
  
  // Error: Insufficient data
  if (data?.error === 'INSUFFICIENT_DATA') {
    return (
      <div className="container mx-auto p-6">
        <Card className="p-8 text-center max-w-2xl mx-auto">
          <div className="text-6xl mb-4">📊</div>
          <h2 className="text-2xl font-bold mb-4">Недостаточно данных</h2>
          <p className="text-gray-600 mb-6">
            Для AI анализа нужно минимум 10 транзакций.
            <br />
            Добавьте больше транзакций чтобы получить персональные рекомендации.
          </p>
          <Button onClick={() => setLocation('/personal-budget')}>
            Добавить транзакции
          </Button>
        </Card>
      </div>
    );
  }
  
  const { financialHealth, aiInsights } = data || {};
  
  if (!financialHealth) {
    return (
      <div className="container mx-auto p-6">
        <Card className="p-8 text-center">
          <h3 className="text-xl font-bold text-red-600">Ошибка загрузки</h3>
          <p className="text-gray-600 mt-2">Не удалось загрузить данные</p>
        </Card>
      </div>
    );
  }
  
  // Status colors
  const statusConfig = {
    healthy: {
      bg: 'bg-green-100',
      text: 'text-green-800',
      border: 'border-green-200',
      label: '✅ Здоровое состояние'
    },
    warning: {
      bg: 'bg-yellow-100',
      text: 'text-yellow-800',
      border: 'border-yellow-200',
      label: '⚠️ Требует внимания'
    },
    danger: {
      bg: 'bg-red-100',
      text: 'text-red-800',
      border: 'border-red-200',
      label: '🚨 Критическая ситуация'
    }
  };
  
  const status = statusConfig[financialHealth.status as keyof typeof statusConfig];
  
  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">🤖 AI Финансовый Анализ</h1>
        <Button onClick={() => refetch()} variant="outline">
          🔄 Обновить
        </Button>
      </div>
      
      {/* Status Card */}
      <Card className={`p-6 border-2 ${status.bg} ${status.border}`}>
        <h2 className={`text-2xl font-bold mb-2 ${status.text}`}>
          {status.label}
        </h2>
        {aiInsights?.summary && (
          <p className="text-lg">{aiInsights.summary}</p>
        )}
      </Card>
      
      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-sm text-gray-600 mb-1">Ежемесячный доход</div>
          <div className="text-2xl font-bold text-green-600">
            +${financialHealth.monthlyIncome.toFixed(0)}
          </div>
        </Card>
        
        <Card className="p-4">
          <div className="text-sm text-gray-600 mb-1">Ежемесячные расходы</div>
          <div className="text-2xl font-bold text-red-600">
            -${financialHealth.monthlyExpenses.toFixed(0)}
          </div>
        </Card>
        
        <Card className="p-4">
          <div className="text-sm text-gray-600 mb-1">Burn Rate</div>
          <div className={`text-2xl font-bold ${
            financialHealth.burnRate > 0 ? 'text-green-600' : 'text-red-600'
          }`}>
            {financialHealth.burnRate > 0 ? '+' : ''}${financialHealth.burnRate.toFixed(0)}
          </div>
        </Card>
      </div>
      
      {/* Savings & Projections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="text-sm text-gray-600 mb-2">Savings Rate</div>
          <div className="text-xl font-bold mb-2">
            {financialHealth.savingsRate.toFixed(1)}%
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(0, financialHealth.savingsRate))}%` }}
            />
          </div>
        </Card>
        
        {financialHealth.daysUntilBroke !== null && (
          <Card className="p-4 border-2 border-red-200 bg-red-50">
            <div className="text-sm text-red-600 font-semibold mb-1">
              ⚠️ Дней до нулевого баланса
            </div>
            <div className="text-3xl font-bold text-red-800 mb-1">
              {financialHealth.daysUntilBroke} дней
            </div>
            <div className="text-sm text-red-600">
              При текущих тратах деньги закончатся
            </div>
          </Card>
        )}
        
        <Card className="p-4">
          <div className="text-sm text-gray-600 mb-1">Прогноз через месяц</div>
          <div className={`text-xl font-bold ${
            financialHealth.projectedBalance > 0 ? 'text-green-600' : 'text-red-600'
          }`}>
            ${financialHealth.projectedBalance.toFixed(0)}
          </div>
        </Card>
      </div>
      
      {/* Predictions */}
      <Card className="p-6 border-blue-200 bg-blue-50">
        <h3 className="text-xl font-bold mb-4">🔮 Прогноз на следующий месяц</h3>
        <div className="text-3xl font-bold text-blue-800 mb-2">
          ${financialHealth.predictions.nextMonthExpenses.toFixed(0)}
        </div>
        
        {financialHealth.predictions.trend === 'increasing' && (
          <div className="text-red-600 font-semibold mb-2">
            📈 Расходы растут! На ${(financialHealth.predictions.nextMonthExpenses - financialHealth.monthlyExpenses).toFixed(0)} больше обычного
          </div>
        )}
        
        {financialHealth.predictions.trend === 'decreasing' && (
          <div className="text-green-600 font-semibold mb-2">
            📉 Расходы снижаются! На ${(financialHealth.monthlyExpenses - financialHealth.predictions.nextMonthExpenses).toFixed(0)} меньше обычного
          </div>
        )}
        
        {financialHealth.predictions.unusualCategories.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="font-semibold">Ожидаемые аномалии:</div>
            {financialHealth.predictions.unusualCategories.map((cat: any, idx: number) => (
              <div key={idx} className="text-sm text-gray-700 bg-white p-2 rounded">
                • {cat.category}: {cat.explanation}
              </div>
            ))}
          </div>
        )}
      </Card>
      
      {/* Top Categories */}
      <Card className="p-6">
        <h3 className="text-xl font-bold mb-4">📊 Топ-5 категорий расходов</h3>
        <div className="space-y-3">
          {financialHealth.topExpenseCategories.map((cat: any, idx: number) => (
            <div key={idx}>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-medium">{cat.category}</span>
                <span className="font-semibold">
                  ${cat.amount.toFixed(0)} ({cat.percentage.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all"
                  style={{ width: `${cat.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
      
      {/* Goals Progress */}
      {financialHealth.goalsProgress.length > 0 && (
        <Card className="p-6">
          <h3 className="text-xl font-bold mb-4">🎯 Прогресс по целям</h3>
          <div className="space-y-4">
            {financialHealth.goalsProgress.map((goal: any, idx: number) => (
              <div key={idx}>
                <div className="flex justify-between mb-2">
                  <span className="font-semibold">{goal.goalName}</span>
                  <span className="text-sm text-gray-600">
                    ${goal.currentAmount.toFixed(0)} / ${goal.targetAmount.toFixed(0)}
                  </span>
                </div>
                
                <div className="w-full bg-gray-200 rounded-full h-3 mb-1">
                  <div 
                    className={`h-3 rounded-full transition-all ${
                      goal.onTrack ? 'bg-green-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.min(100, goal.progress)}%` }}
                  />
                </div>
                
                <div className="text-sm">
                  {goal.onTrack ? (
                    <span className="text-green-600">
                      ✓ Достигнешь за {goal.monthsRemaining} месяцев
                    </span>
                  ) : (
                    <span className="text-red-600">
                      ⚠️ Нужно откладывать ${goal.requiredMonthlySaving.toFixed(0)}/месяц 
                      (сейчас ${((financialHealth.monthlyIncome * financialHealth.savingsRate) / 100).toFixed(0)})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      
      {/* Anomalies */}
      {financialHealth.anomalies.length > 0 && (
        <Card className="p-6 border-yellow-200 bg-yellow-50">
          <h3 className="text-xl font-bold mb-4">🔍 Необычные траты</h3>
          <div className="space-y-2">
            {financialHealth.anomalies.map((anomaly: any, idx: number) => (
              <div key={idx} className="bg-white p-3 rounded">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-sm">{anomaly.date}</span>
                  <span className="text-red-600 font-bold">
                    ${anomaly.amount.toFixed(0)}
                  </span>
                </div>
                <div className="text-sm text-gray-700">{anomaly.description}</div>
                <div className="text-xs text-gray-500 mt-1">{anomaly.explanation}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
      
      {/* AI Insights */}
      {aiInsights && (
        <>
          <Card className="p-6">
            <h3 className="text-xl font-bold mb-4">💡 Ключевые инсайты</h3>
            <ul className="space-y-2">
              {aiInsights.keyInsights.map((insight: string, idx: number) => (
                <li key={idx} className="flex items-start">
                  <span className="text-blue-600 mr-2 mt-1">•</span>
                  <span>{insight}</span>
                </li>
              ))}
            </ul>
          </Card>
          
          <Card className="p-6 bg-green-50 border-green-200">
            <h3 className="text-xl font-bold mb-4 text-green-800">🎯 Рекомендации</h3>
            <ul className="space-y-2">
              {aiInsights.recommendations.map((rec: string, idx: number) => (
                <li key={idx} className="flex items-start">
                  <span className="text-green-600 mr-2 mt-1">✓</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </Card>
          
          {aiInsights.warnings.length > 0 && (
            <Card className="p-6 border-2 border-red-300 bg-red-50">
              <h3 className="text-xl font-bold mb-4 text-red-800">⚠️ Предупреждения</h3>
              <ul className="space-y-2">
                {aiInsights.warnings.map((warn: string, idx: number) => (
                  <li key={idx} className="flex items-start text-red-700">
                    <span className="mr-2 mt-1">⚠️</span>
                    <span>{warn}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
      
      {/* Ask AI */}
      <Card className="p-6 bg-purple-50 border-purple-200">
        <h3 className="text-xl font-bold mb-2">💬 Спросить AI</h3>
        <p className="text-gray-600 mb-4">
          Задайте вопрос о конкретной покупке
        </p>
        
        <div className="space-y-4">
          <Input
            placeholder="Например: Могу ли я купить iPhone?"
            value={askQuestion}
            onChange={(e) => setAskQuestion(e.target.value)}
            className="bg-white"
          />
          
          <Input
            type="number"
            placeholder="Сумма покупки ($)"
            value={askAmount}
            onChange={(e) => setAskAmount(e.target.value)}
            className="bg-white"
          />
          
          <Button
            onClick={() => {
              if (askQuestion && askAmount) {
                askMutation.mutate({
                  question: askQuestion,
                  amount: Number(askAmount)
                });
              }
            }}
            disabled={!askQuestion || !askAmount || askMutation.isPending}
            className="w-full"
          >
            {askMutation.isPending ? 'Думаю...' : '💭 Спросить AI'}
          </Button>
          
          {askMutation.data?.answer && (
            <Card className="p-4 bg-white border-purple-300">
              <div className="font-semibold mb-2 text-purple-800">💡 Ответ AI:</div>
              <div className="whitespace-pre-wrap text-gray-800">
                {askMutation.data.answer}
              </div>
            </Card>
          )}
          
          {askMutation.isError && (
            <div className="text-red-600 text-sm">
              Ошибка: не удалось получить ответ. Проверьте API ключ.
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
