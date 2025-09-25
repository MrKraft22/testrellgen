import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown } from "lucide-react";

interface TrendChartProps {
  data?: Array<{
    date: string;
    income: number;
    expenses: number;
    freeCapital: number;
  }>;
  partner?: {
    name: string;
    color: "blue" | "pink";
    activeIncome?: string | null;
    passiveIncome?: string | null;
    investmentReturns?: string | null;
    basicExpenses?: string | null;
    personalExpenses?: string | null;
    investments?: string | null;
  };
  className?: string;
}

const mockData = [
  { date: "Jan", income: 5500, expenses: 3800, freeCapital: 1700 },
  { date: "Feb", income: 5200, expenses: 4100, freeCapital: 1100 },
  { date: "Mar", income: 5800, expenses: 3900, freeCapital: 1900 },
  { date: "Apr", income: 6000, expenses: 4200, freeCapital: 1800 },
  { date: "May", income: 5900, expenses: 3700, freeCapital: 2200 },
  { date: "Jun", income: 6200, expenses: 4000, freeCapital: 2200 },
  { date: "Jul", income: 6500, expenses: 4300, freeCapital: 2200 },
];

export default function TrendChart({ data, partner, className = "" }: TrendChartProps) {
  const chartColor = partner?.color === "pink" ? "#ec4899" : "#2563eb";
  const chartColorLight = partner?.color === "pink" ? "#fdf2f8" : "#eff6ff";
  
  // Генерируем реальные данные на основе данных партнера
  const generateDataFromPartner = () => {
    if (!partner) return mockData;
    
    const currentIncome = Number(partner.activeIncome || 0) + 
                         Number(partner.passiveIncome || 0) + 
                         Number(partner.investmentReturns || 0);
    
    const currentExpenses = Number(partner.basicExpenses || 0) + 
                           Number(partner.personalExpenses || 0) + 
                           Number(partner.investments || 0);
    
    const currentFreeCapital = currentIncome - currentExpenses;
    
    // Генерируем данные за последние 7 месяцев с небольшими вариациями
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
    
    return months.map((month, index) => {
      const variationFactor = 0.8 + (Math.random() * 0.4); // ±20% вариация
      const income = Math.round(currentIncome * variationFactor);
      const expenses = Math.round(currentExpenses * variationFactor);
      const freeCapital = income - expenses;
      
      return {
        date: month,
        income,
        expenses,
        freeCapital
      };
    });
  };
  
  const chartData = data || generateDataFromPartner();
  
  // Вычисляем тренд
  const firstValue = chartData[0]?.freeCapital || 0;
  const lastValue = chartData[chartData.length - 1]?.freeCapital || 0;
  const trend = lastValue - firstValue;
  const trendPercentage = firstValue !== 0 ? ((trend / firstValue) * 100).toFixed(1) : "0.0";

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-md">
          <p className="font-medium text-gray-900">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: ${entry.value.toLocaleString()}
            </p>
          ))}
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
            Financial Trend
            {partner && (
              <Badge 
                variant="secondary" 
                className="ml-2"
                style={{ 
                  backgroundColor: chartColorLight,
                  color: chartColor,
                  borderColor: chartColor + "30"
                }}
              >
                {partner.name}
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
      </CardHeader>
      <CardContent className="pt-2">
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorFreeCapital" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColor} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={chartColor} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis 
                dataKey="date" 
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: '#64748b' }}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area 
                type="monotone" 
                dataKey="freeCapital" 
                stroke={chartColor}
                strokeWidth={3}
                fillOpacity={1} 
                fill="url(#colorFreeCapital)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        
        {/* Mini Stats */}
        <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-gray-100">
          <div className="text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Avg Income</p>
            <p className="text-lg font-semibold text-gray-900">
              ${(chartData.reduce((acc, curr) => acc + curr.income, 0) / chartData.length / 1000).toFixed(1)}k
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Avg Expenses</p>
            <p className="text-lg font-semibold text-gray-900">
              ${(chartData.reduce((acc, curr) => acc + curr.expenses, 0) / chartData.length / 1000).toFixed(1)}k
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Current</p>
            <p className="text-lg font-semibold" style={{ color: chartColor }}>
              ${(lastValue / 1000).toFixed(1)}k
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}