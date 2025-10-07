import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { TrendingUp, TrendingDown, BarChart3, PieChart as PieIcon, Calendar, Filter } from "lucide-react";
import type { Partner } from "@shared/schema";

interface EnhancedStatisticsProps {
  partner: Partner;
  className?: string;
}

interface StatisticsData {
  categoryTrends: Array<{
    category: string;
    periods: Array<{
      period: string;
      income: number;
      expense: number;
      count: number;
    }>;
  }>;
  timeTrends: Array<{
    period: string;
    totalIncome: number;
    totalExpense: number;
    netBalance: number;
    transactionCount: number;
  }>;
  topCategories: Array<{
    category: string;
    totalAmount: number;
    percentage: number;
    transactionCount: number;
  }>;
}

interface AnalyticsData {
  weeklyAverages: Array<{
    weekStart: string;
    avgIncome: number;
    avgExpense: number;
    avgBalance: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    income: number;
    expense: number;
    balance: number;
    transactionCount: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    amount: number;
    percentage: number;
    count: number;
  }>;
}

const COLORS = [
  '#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', 
  '#db2777', '#0891b2', '#65a30d', '#c2410c', '#7c2d12'
];

export default function EnhancedStatistics({ partner, className = "" }: EnhancedStatisticsProps) {
  const [period, setPeriod] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [activeTab, setActiveTab] = useState('overview');
  
  const userId = partner.userId || partner.id;
  const chartColor = partner.color === "pink" ? "#ec4899" : "#2563eb";
  const chartColorLight = partner.color === "pink" ? "#fdf2f8" : "#eff6ff";

  // Statistics query - основная статистика
  const { data: statistics, isLoading: statsLoading } = useQuery<StatisticsData>({
    queryKey: [`/api/users/${userId}/statistics?period=${period}`],
    staleTime: 2 * 60 * 1000, // 2 минуты
  });

  // Analytics query - расширенная аналитика за последние 6 месяцев
  const { data: analytics, isLoading: analyticsLoading } = useQuery<AnalyticsData>({
    queryKey: [`/api/users/${userId}/analytics?startDate=${getDateRange().startDate}&endDate=${getDateRange().endDate}`],
    staleTime: 2 * 60 * 1000, // 2 минуты
  });

  function getDateRange() {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - 6, 1).toISOString().split('T')[0];
    const endDate = now.toISOString().split('T')[0];
    return { startDate, endDate };
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    
    if (active && payload && Array.isArray(payload) && payload.length > 0) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-md z-50">
          <p className="font-medium text-gray-900 mb-2">
            {label || 'Данные'}
          </p>
          {payload.map((entry: any, index: number) => {
            const value = typeof entry.value === 'number' ? entry.value : Number(entry.value) || 0;
            const name = entry.name || entry.dataKey || 'Значение';
            const color = entry.color || '#666';
            
            return (
              <div key={index} className="flex items-center justify-between text-sm mb-1">
                <span className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-sm" 
                    style={{ backgroundColor: color }}
                  />
                  {name}:
                </span>
                <span className="font-semibold" style={{ color }}>
                  ${Math.abs(value).toLocaleString('en-US', { 
                    minimumFractionDigits: 0, 
                    maximumFractionDigits: 2 
                  })}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    return null;
  };

  const renderTimeChart = () => {
    if (!statistics?.timeTrends || statistics.timeTrends.length === 0) {
      return (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Тренды по времени
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center h-64 text-gray-500">
              Недостаточно данных для отображения трендов
            </div>
          </CardContent>
        </Card>
      );
    }

    // Безопасная обработка данных
    const safeTimeTrends = statistics.timeTrends.map(item => ({
      period: item.period || 'N/A',
      totalIncome: Number(item.totalIncome) || 0,
      totalExpense: Number(item.totalExpense) || 0,
      netBalance: Number(item.netBalance) || 0,
      transactionCount: Number(item.transactionCount) || 0,
    }));

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Тренды по времени
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={safeTimeTrends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="period" />
              <YAxis />
              <Tooltip content={<CustomTooltip />} />
              <Area 
                type="monotone" 
                dataKey="totalIncome" 
                stackId="1"
                stroke="#16a34a" 
                fill="#16a34a"
                fillOpacity={0.6}
                name="Доходы"
              />
              <Area 
                type="monotone" 
                dataKey="totalExpense" 
                stackId="2"
                stroke="#dc2626" 
                fill="#dc2626"
                fillOpacity={0.6}
                name="Расходы"
              />
              <Area 
                type="monotone" 
                dataKey="netBalance" 
                stackId="3"
                stroke={chartColor}
                fill={chartColor}
                fillOpacity={0.3}
                name="Чистый баланс"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    );
  };

  const renderCategoryChart = () => {
    if (!statistics?.topCategories || statistics.topCategories.length === 0) {
      return (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieIcon className="w-5 h-5" />
              Топ категории
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center h-64 text-gray-500">
              Нет данных по категориям
            </div>
          </CardContent>
        </Card>
      );
    }

    const safeTopCategories = statistics.topCategories.slice(0, 6).map((category, index) => ({
      category: category.category || 'Без категории',
      totalAmount: Number(category.totalAmount) || 0,
      percentage: Number(category.percentage) || 0,
      transactionCount: Number(category.transactionCount) || 0,
      color: COLORS[index % COLORS.length]
    }));

    const pieData = safeTopCategories.map((category, index) => ({
      name: category.category,
      value: category.totalAmount,
      percentage: category.percentage,
      fill: category.color
    }));

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PieIcon className="w-5 h-5" />
            Топ категории
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                  label={({ name, percentage }) => `${name}: ${percentage.toFixed(1)}%`}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value: number) => [`$${value.toLocaleString()}`, 'Сумма']}
                />
              </PieChart>
            </ResponsiveContainer>
            
            <div className="space-y-2">
              {safeTopCategories.map((category, index) => (
                <div key={category.category} className="flex items-center justify-between p-2 rounded">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: category.color }}
                    />
                    <span className="text-sm font-medium">{category.category}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">${category.totalAmount.toLocaleString()}</div>
                    <div className="text-xs text-gray-500">{category.transactionCount} транзакций</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderCategoryTrends = () => {
    if (!statistics?.categoryTrends || statistics.categoryTrends.length === 0) {
      return (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Тренды по категориям
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center h-64 text-gray-500">
              Недостаточно данных для анализа трендов
            </div>
          </CardContent>
        </Card>
      );
    }

    // Безопасная обработка категорий
    const safeCategoryTrends = statistics.categoryTrends.slice(0, 5).map(category => ({
      ...category,
      periods: category.periods?.map(period => ({
        period: period.period || 'N/A',
        income: Number(period.income) || 0,
        expense: Number(period.expense) || 0,
        count: Number(period.count) || 0,
      })) || []
    }));

    // Берем топ 5 категорий для графика
    const topCategoryTrends = safeCategoryTrends;
    
    // Преобразуем данные для графика - проверяем наличие данных
    const firstCategoryPeriods = topCategoryTrends[0]?.periods || [];
    const chartData = firstCategoryPeriods.map(periodData => {
      const item: any = { period: periodData.period };
      topCategoryTrends.forEach((category, index) => {
        const categoryPeriod = category.periods.find(p => p.period === periodData.period);
        item[`category_${index}`] = categoryPeriod ? categoryPeriod.expense : 0;
      });
      return item;
    });

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Тренды по категориям
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="period" />
              <YAxis />
              <Tooltip content={<CustomTooltip />} />
              {topCategoryTrends.map((category, index) => (
                <Bar 
                  key={category.category}
                  dataKey={`category_${index}`} 
                  fill={COLORS[index % COLORS.length]}
                  name={category.category}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
          
          <div className="flex flex-wrap gap-2 mt-4">
            {topCategoryTrends.map((category, index) => (
              <Badge 
                key={category.category}
                variant="secondary" 
                style={{ 
                  backgroundColor: COLORS[index % COLORS.length] + '20',
                  color: COLORS[index % COLORS.length],
                  borderColor: COLORS[index % COLORS.length] + '40'
                }}
              >
                {category.category}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderAnalytics = () => {
    if (!analytics) return null;

    return (
      <div className="space-y-6">
        {/* Monthly trends */}
        <Card>
          <CardHeader>
            <CardTitle>Месячные тренды</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={analytics.monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Line 
                  type="monotone" 
                  dataKey="income" 
                  stroke="#16a34a" 
                  strokeWidth={2}
                  name="Доходы"
                />
                <Line 
                  type="monotone" 
                  dataKey="expense" 
                  stroke="#dc2626" 
                  strokeWidth={2}
                  name="Расходы"
                />
                <Line 
                  type="monotone" 
                  dataKey="balance" 
                  stroke={chartColor} 
                  strokeWidth={3}
                  name="Баланс"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Weekly averages */}
        <Card>
          <CardHeader>
            <CardTitle>Средние недельные показатели</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={analytics.weeklyAverages}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="weekStart" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="avgIncome" fill="#16a34a" name="Ср. доход в день" />
                <Bar dataKey="avgExpense" fill="#dc2626" name="Ср. расход в день" />
                <Bar dataKey="avgBalance" fill={chartColor} name="Ср. баланс в день" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    );
  };

  if (statsLoading || analyticsLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Расширенная статистика</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="h-64 bg-gray-100 rounded animate-pulse" />
            <div className="h-64 bg-gray-100 rounded animate-pulse" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6" />
            Расширенная статистика
            <Badge 
              variant="secondary" 
              style={{ 
                backgroundColor: chartColorLight,
                color: chartColor,
                borderColor: chartColor + "30"
              }}
            >
              {partner.name}
            </Badge>
          </CardTitle>
          
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-500" />
            <Select value={period} onValueChange={(value: any) => setPeriod(value)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Недели</SelectItem>
                <SelectItem value="month">Месяцы</SelectItem>
                <SelectItem value="quarter">Кварталы</SelectItem>
                <SelectItem value="year">Годы</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Обзор</TabsTrigger>
            <TabsTrigger value="categories">Категории</TabsTrigger>
            <TabsTrigger value="analytics">Аналитика</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overview" className="space-y-6 mt-6">
            {renderTimeChart()}
            {renderCategoryChart()}
          </TabsContent>
          
          <TabsContent value="categories" className="space-y-6 mt-6">
            {renderCategoryTrends()}
            {renderCategoryChart()}
          </TabsContent>
          
          <TabsContent value="analytics" className="space-y-6 mt-6">
            {renderAnalytics()}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}