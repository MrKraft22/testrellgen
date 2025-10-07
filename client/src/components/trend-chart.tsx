import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart, ReferenceLine } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { format, addDays, parseISO, startOfDay, endOfDay } from "date-fns";
import { ru } from "date-fns/locale";
import { useState } from "react";
import type { DailyTransaction, RecurringTransaction } from "@shared/schema";
import { Button } from "@/components/ui/button";

interface TrendChartProps {
  userId: number; // User-centric: use userId instead of partnerId
  partnerName?: string;
  partnerColor?: "blue" | "pink";
  dateRange?: { start: string; end: string };
  className?: string;
}

interface ChartDataPoint {
  date: string;
  income: number;
  expenses: number;
  freeCapitalActual: number | null;
  freeCapitalForecast: number | null;
  isActual: boolean;
  isForecast: boolean;
}

export default function TrendChart({ 
  userId, 
  partnerName, 
  partnerColor = "blue", 
  dateRange,
  className = "" 
}: TrendChartProps) {
  const chartColor = partnerColor === "pink" ? "#ec4899" : "#2563eb";
  const chartColorLight = partnerColor === "pink" ? "#fdf2f8" : "#eff6ff";
  
  const today = format(new Date(), 'yyyy-MM-dd');
  
  // Default date range: 30 days before today to 30 days after
  const defaultStart = format(addDays(new Date(), -30), 'yyyy-MM-dd');
  const defaultEnd = format(addDays(new Date(), 30), 'yyyy-MM-dd');
  
  const start = dateRange?.start || defaultStart;
  const end = dateRange?.end || defaultEnd;
  
  // State for line visibility
  const [visibleLines, setVisibleLines] = useState<'all' | 'income' | 'expense' | 'capital'>('all');

  // Fetch initial capital (sum of all wallets) - user-centric with couple authorization
  const { data: initialCapitalData } = useQuery<{ initialCapital: number; walletsCount: number }>({
    queryKey: [`/api/users/${userId}/initial-capital`],
    enabled: !!userId,
  });

  // Fetch actual transactions - user-centric with couple authorization
  const { data: transactions = [] } = useQuery<DailyTransaction[]>({
    queryKey: [`/api/users/${userId}/transactions?startDate=${start}&endDate=${today}`],
    enabled: !!userId,
  });
  
  // Fetch recurring transactions for forecast - user-centric (returns current user's data)
  const { data: recurringTransactions = [] } = useQuery<RecurringTransaction[]>({
    queryKey: ['/api/planning/recurring-transactions'],
    enabled: !!userId,
  });

  // Fetch future purchases for forecast - user-centric (returns current user's data)
  const { data: futurePurchases = [] } = useQuery<any[]>({
    queryKey: ['/api/planning/future-purchases'],
    enabled: !!userId,
  });
  
  // Aggregate actual transactions by date (normalized)
  const actualDataMap = new Map<string, { income: number; expenses: number }>();
  
  // No need to filter by userId - backend already returns user-specific data
  transactions.forEach((tx) => {
    // Normalize date to yyyy-MM-dd format
    const dateKey = format(parseISO(tx.date), 'yyyy-MM-dd');
    const existing = actualDataMap.get(dateKey) || { income: 0, expenses: 0 };
    
    if (tx.type === 'income') {
      existing.income += Number(tx.amount || 0);
    } else if (tx.type === 'expense') {
      existing.expenses += Number(tx.amount || 0);
    }
    
    actualDataMap.set(dateKey, existing);
  });
  
  // Generate forecast based on recurring transactions
  const forecastDataMap = new Map<string, { income: number; expenses: number }>();
  
  // Calculate daily forecast from recurring transactions
  const dailyRecurring = { income: 0, expenses: 0 };
  // No need to filter by userId - backend returns current user's data
  recurringTransactions.forEach((rt) => {
    const monthlyAmount = Number(rt.amount || 0);
    const dailyAmount = monthlyAmount / 30; // Approximate daily amount
    
    if (rt.type === 'income') {
      dailyRecurring.income += dailyAmount;
    } else if (rt.type === 'expense') {
      dailyRecurring.expenses += dailyAmount;
    }
  });
  
  // Generate forecast data points
  let currentDate = new Date(today);
  const endDate = new Date(end);
  
  while (currentDate <= endDate) {
    const dateStr = format(currentDate, 'yyyy-MM-dd');
    forecastDataMap.set(dateStr, { ...dailyRecurring });
    currentDate = addDays(currentDate, 1);
  }

  // Add future purchases to forecast (on specific target dates)
  // No need to filter by userId - backend returns current user's data
  futurePurchases.forEach((purchase: any) => {
    if (
      purchase.isActive &&
      !purchase.isPurchased &&
      purchase.targetDate &&
      purchase.targetDate > today &&
      purchase.targetDate <= end
    ) {
      const existingForecast = forecastDataMap.get(purchase.targetDate) || { income: 0, expenses: 0 };
      existingForecast.expenses += Number(purchase.amount || 0);
      forecastDataMap.set(purchase.targetDate, existingForecast);
    }
  });
  
  // Combine actual and forecast data with CUMULATIVE capital calculation
  const chartData: ChartDataPoint[] = [];
  const initialCapital = initialCapitalData?.initialCapital || 0;
  
  let currentIter = new Date(start);
  const endIter = new Date(end);
  let runningCapital = initialCapital; // Start with initial capital from wallets
  
  while (currentIter <= endIter) {
    const dateStr = format(currentIter, 'yyyy-MM-dd');
    const isBeforeToday = dateStr < today;
    const isToday = dateStr === today;
    const isAfterToday = dateStr > today;
    
    const actual = actualDataMap.get(dateStr) || { income: 0, expenses: 0 };
    const forecast = forecastDataMap.get(dateStr) || { income: 0, expenses: 0 };
    
    const income = isAfterToday ? forecast.income : actual.income;
    const expenses = isAfterToday ? forecast.expenses : actual.expenses;
    
    // ✅ CUMULATIVE CAPITAL: Capital(d) = Capital(d-1) + Income(d) - Expense(d)
    runningCapital = runningCapital + income - expenses;
    
    chartData.push({
      date: format(currentIter, 'dd MMM', { locale: ru }),
      income: Math.round(income),
      expenses: Math.round(expenses),
      freeCapitalActual: !isAfterToday ? Math.round(runningCapital) : null,
      freeCapitalForecast: isAfterToday ? Math.round(runningCapital) : null,
      isActual: !isAfterToday,
      isForecast: isAfterToday,
    });
    
    currentIter = addDays(currentIter, 1);
  }
  
  // Find today's index for ReferenceLine
  const todayLabel = format(new Date(), 'dd MMM', { locale: ru });
  const todayIndex = chartData.findIndex(d => d.date === todayLabel);
  
  // Calculate trend (based on actual data only)
  const actualData = chartData.filter(d => d.isActual);
  const firstValue = actualData[0]?.freeCapitalActual || 0;
  const lastActualValue = actualData[actualData.length - 1]?.freeCapitalActual || 0;
  const trend = lastActualValue - firstValue;
  const trendPercentage = firstValue !== 0 ? ((trend / firstValue) * 100).toFixed(1) : "0.0";

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = chartData.find(d => d.date === label);
      const status = dataPoint?.isForecast ? 'Прогноз' : 'Факт';
      
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-md">
          <p className="font-medium text-gray-900">{label}</p>
          <p className="text-xs text-gray-500 mb-2">{status}</p>
          <div className="space-y-1">
            {(visibleLines === 'all' || visibleLines === 'income') && dataPoint && (
              <p className="text-sm flex items-center justify-between gap-3">
                <span className="text-green-600">Доход:</span>
                <span className="font-medium">${dataPoint.income.toLocaleString()}</span>
              </p>
            )}
            {(visibleLines === 'all' || visibleLines === 'expense') && dataPoint && (
              <p className="text-sm flex items-center justify-between gap-3">
                <span className="text-red-600">Расход:</span>
                <span className="font-medium">${dataPoint.expenses.toLocaleString()}</span>
              </p>
            )}
            {(visibleLines === 'all' || visibleLines === 'capital') && dataPoint && (
              <p className="text-sm flex items-center justify-between gap-3">
                <span style={{ color: chartColor }}>Капитал:</span>
                <span className="font-medium">${(dataPoint.freeCapitalActual ?? dataPoint.freeCapitalForecast ?? 0).toLocaleString()}</span>
              </p>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Финансовый тренд
            {partnerName && (
              <Badge 
                variant="secondary" 
                className="ml-2"
                style={{ 
                  backgroundColor: chartColorLight,
                  color: chartColor,
                  borderColor: chartColor + "30"
                }}
              >
                {partnerName}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center space-x-2">
            {trend >= 0 ? (
              <TrendingUp className="w-4 h-4 text-green-500" />
            ) : (
              <TrendingDown className="w-4 h-4 text-red-500" />
            )}
            <span className={`text-sm font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {trend >= 0 ? '+' : ''}{trendPercentage}%
            </span>
          </div>
        </div>
        
        {/* Line visibility toggle buttons */}
        <div className="flex gap-2 mt-4">
          <Button
            variant={visibleLines === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setVisibleLines('all')}
            className="text-xs"
            data-testid="button-chart-all"
          >
            Все
          </Button>
          <Button
            variant={visibleLines === 'income' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setVisibleLines('income')}
            className="text-xs"
            style={visibleLines === 'income' ? { backgroundColor: '#10b981', borderColor: '#10b981' } : {}}
            data-testid="button-chart-income"
          >
            Доход
          </Button>
          <Button
            variant={visibleLines === 'expense' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setVisibleLines('expense')}
            className="text-xs"
            style={visibleLines === 'expense' ? { backgroundColor: '#ef4444', borderColor: '#ef4444' } : {}}
            data-testid="button-chart-expense"
          >
            Расход
          </Button>
          <Button
            variant={visibleLines === 'capital' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setVisibleLines('capital')}
            className="text-xs"
            style={visibleLines === 'capital' ? { backgroundColor: chartColor, borderColor: chartColor } : {}}
            data-testid="button-chart-capital"
          >
            Капитал
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <defs>
                <linearGradient id={`colorFreeCapital-${userId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColor} stopOpacity={0.1}/>
                  <stop offset="95%" stopColor={chartColor} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis 
                dataKey="date" 
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
                interval="preserveStartEnd"
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
              />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Vertical line for "Today" */}
              {todayIndex >= 0 && (
                <ReferenceLine 
                  x={chartData[todayIndex]?.date} 
                  stroke="#94a3b8" 
                  strokeDasharray="5 5" 
                  label={{ value: 'Сегодня', position: 'top', fill: '#64748b', fontSize: 11 }}
                />
              )}
              
              {/* Income Line (Green) */}
              {(visibleLines === 'all' || visibleLines === 'income') && (
                <Line 
                  type="monotone" 
                  dataKey="income" 
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                  name="Доход"
                />
              )}
              
              {/* Expense Line (Red) */}
              {(visibleLines === 'all' || visibleLines === 'expense') && (
                <Line 
                  type="monotone" 
                  dataKey="expenses" 
                  stroke="#ef4444"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                  name="Расход"
                />
              )}
              
              {/* Capital Actual Data Line (solid) */}
              {(visibleLines === 'all' || visibleLines === 'capital') && (
                <Line 
                  type="monotone" 
                  dataKey="freeCapitalActual" 
                  stroke={chartColor}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  name="Капитал"
                />
              )}
              
              {/* Capital Forecast Data Line (dashed) */}
              {(visibleLines === 'all' || visibleLines === 'capital') && (
                <Line 
                  type="monotone" 
                  dataKey="freeCapitalForecast" 
                  stroke={chartColor}
                  strokeWidth={2.5}
                  strokeDasharray="5 5"
                  dot={false}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  name="Капитал (прогноз)"
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
        
        {/* Mini Stats */}
        <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-gray-100">
          <div className="text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Ср. доход</p>
            <p className="text-lg font-semibold text-gray-900">
              ${actualData.length > 0 ? (actualData.reduce((acc, curr) => acc + curr.income, 0) / actualData.length / 1000).toFixed(1) : '0.0'}k
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Ср. расход</p>
            <p className="text-lg font-semibold text-gray-900">
              ${actualData.length > 0 ? (actualData.reduce((acc, curr) => acc + curr.expenses, 0) / actualData.length / 1000).toFixed(1) : '0.0'}k
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Текущий</p>
            <p className="text-lg font-semibold" style={{ color: chartColor }}>
              ${(lastActualValue / 1000).toFixed(1)}k
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}