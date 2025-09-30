import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Dot } from "recharts";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { TrendingUp, TrendingDown } from "lucide-react";

type Calibration = {
  id: number;
  walletId: number;
  actualBalance: number;
  calibrationDate: string;
};

type ChartDataPoint = {
  date: string;
  balance: number;
  isCalibration: boolean;
};

export function CapitalGrowthChart() {
  const { data: calibrations = [], isLoading } = useQuery<Calibration[]>({
    queryKey: ["/api/calibrations"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>График роста капитала</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center text-gray-500">
            Загрузка...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (calibrations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>График роста капитала</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex flex-col items-center justify-center text-gray-500">
            <p className="mb-2">Нет данных калибровок</p>
            <p className="text-sm text-gray-400">
              Сделайте калибровку кошельков для отслеживания роста капитала
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Группируем калибровки по датам и суммируем балансы
  const dailyBalances = calibrations.reduce((acc, cal) => {
    const date = cal.calibrationDate.split("T")[0];
    if (!acc[date]) {
      acc[date] = 0;
    }
    acc[date] += cal.actualBalance;
    return acc;
  }, {} as Record<string, number>);

  // Преобразуем в массив точек для графика
  const chartData: ChartDataPoint[] = Object.entries(dailyBalances)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, balance]) => ({
      date,
      balance: Math.round(balance * 100) / 100,
      isCalibration: true,
    }));

  // Рассчитываем изменение капитала
  const firstBalance = chartData[0]?.balance || 0;
  const lastBalance = chartData[chartData.length - 1]?.balance || 0;
  const change = lastBalance - firstBalance;
  const changePercent = firstBalance > 0 ? (change / firstBalance) * 100 : 0;

  // Определяем цвет линии в зависимости от тренда
  const lineColor = change >= 0 ? "#10b981" : "#ef4444";
  const TrendIcon = change >= 0 ? TrendingUp : TrendingDown;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle>График роста капитала</CardTitle>
            <p className="text-sm text-gray-600 mt-1">
              Реальный капитал на основе калибровок
            </p>
          </div>
          <div className="flex items-center gap-2">
            <TrendIcon 
              className={`w-5 h-5 ${change >= 0 ? 'text-green-500' : 'text-red-500'}`} 
            />
            <div className="text-right">
              <div className="text-2xl font-bold">
                ${lastBalance.toFixed(2)}
              </div>
              <div className={`text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {change >= 0 ? '+' : ''}{change.toFixed(2)} ({changePercent.toFixed(1)}%)
              </div>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="date"
              tickFormatter={(value) => format(new Date(value), "d MMM", { locale: ru })}
              stroke="#6b7280"
              fontSize={12}
            />
            <YAxis
              stroke="#6b7280"
              fontSize={12}
              tickFormatter={(value) => `$${value}`}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const data = payload[0].payload as ChartDataPoint;
                return (
                  <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                    <p className="text-sm font-semibold mb-1">
                      {format(new Date(data.date), "d MMMM yyyy", { locale: ru })}
                    </p>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: lineColor }}
                      />
                      <p className="text-sm">
                        Баланс: <span className="font-bold">${data.balance.toFixed(2)}</span>
                      </p>
                    </div>
                    {data.isCalibration && (
                      <p className="text-xs text-gray-500 mt-1">📍 Точка калибровки</p>
                    )}
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="balance"
              stroke={lineColor}
              strokeWidth={3}
              dot={(props: any) => {
                const { cx, cy, payload } = props;
                return (
                  <Dot
                    cx={cx}
                    cy={cy}
                    r={payload.isCalibration ? 6 : 4}
                    fill={lineColor}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 8 }}
            />
          </LineChart>
        </ResponsiveContainer>
        <div className="mt-4 text-xs text-gray-500 text-center">
          Показаны {chartData.length} точек калибровки
        </div>
      </CardContent>
    </Card>
  );
}
