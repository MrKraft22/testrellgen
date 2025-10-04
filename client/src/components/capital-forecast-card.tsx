import { TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface CapitalForecastCardProps {
  income: number;
  expenses: number;
  plannedPurchases?: number;
  currentCapital: number;
}

export function CapitalForecastCard({ income, expenses, plannedPurchases = 0, currentCapital }: CapitalForecastCardProps) {
  // Calculate monthly projection (actual + planned)
  const totalExpenses = expenses + plannedPurchases;
  const monthlyDelta = income - totalExpenses;
  const isGrowing = monthlyDelta > 0;
  
  // Calculate percentage change (if we have expenses to compare against)
  const percentageChange = expenses > 0 
    ? Math.abs((monthlyDelta / expenses) * 100)
    : monthlyDelta > 0 
      ? 100 
      : 0;

  // Generate motivating message
  const getMessage = () => {
    if (isGrowing) {
      if (percentageChange > 50) {
        return "Отличная работа! Вы тратите меньше денег за день чем обычно!";
      } else if (percentageChange > 20) {
        return "Хороший темп накоплений. Продолжайте в том же духе!";
      } else {
        return "Вы на верном пути к финансовой стабильности.";
      }
    } else {
      if (Math.abs(percentageChange) > 50) {
        return "Критический уровень расходов. Рекомендуем пересмотреть бюджет.";
      } else if (Math.abs(percentageChange) > 20) {
        return "Расходы превышают доходы. Постарайтесь сократить траты.";
      } else {
        return "Незначительный дефицит. Небольшая корректировка поможет.";
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-6">
      <Card className={`border-2 ${isGrowing ? "border-green-300 bg-gradient-to-br from-green-50 to-white dark:from-green-950 dark:to-gray-900" : "border-red-300 bg-gradient-to-br from-red-50 to-white dark:from-red-950 dark:to-gray-900"}`}>
        <CardContent className="p-3 sm:p-4 lg:p-6">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className={`p-2 sm:p-3 rounded-full ${isGrowing ? "bg-green-200 dark:bg-green-800" : "bg-red-200 dark:bg-red-800"}`}>
                {isGrowing ? (
                  <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-green-700 dark:text-green-300" />
                ) : (
                  <TrendingDown className="w-5 h-5 sm:w-6 sm:h-6 text-red-700 dark:text-red-300" />
                )}
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-1">Прогноз динамики капитала</p>
                <h3 className={`text-lg sm:text-2xl font-bold ${isGrowing ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                  Капитал {isGrowing ? "растёт" : "падает"}
                </h3>
              </div>
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600 dark:text-gray-400">Изменение за период:</span>
              <span className={`font-bold text-lg ${isGrowing ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                {isGrowing ? "+" : ""}${Math.abs(monthlyDelta).toLocaleString()} ({isGrowing ? "+" : ""}{percentageChange.toFixed(1)}%)
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-blue-300 bg-gradient-to-br from-blue-50 to-white dark:from-blue-950 dark:to-gray-900">
        <CardContent className="p-6">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">При текущих</p>
              <div className="flex items-baseline gap-2">
                <span className="text-xs text-gray-500">Доход:</span>
                <span className="font-semibold text-green-600">${income.toLocaleString()}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xs text-gray-500">Расход:</span>
                <span className="font-semibold text-red-600">${expenses.toLocaleString()}</span>
              </div>
              {plannedPurchases > 0 && (
                <div className="flex items-baseline gap-2">
                  <span className="text-xs text-gray-500">Планируемые:</span>
                  <span className="font-semibold text-purple-600">${plannedPurchases.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
          
          <p className={`text-sm mt-4 p-3 rounded-lg ${isGrowing ? "bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200" : "bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200"}`}>
            {getMessage()}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
