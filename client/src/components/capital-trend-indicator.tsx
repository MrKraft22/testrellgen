import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface CapitalTrendIndicatorProps {
  income: number;
  expenses: number;
  currentCapital?: number;
  className?: string;
}

export function CapitalTrendIndicator({ 
  income, 
  expenses, 
  currentCapital = 0,
  className = "" 
}: CapitalTrendIndicatorProps) {
  const monthlyFlow = income - expenses;
  const isGrowing = monthlyFlow > 0;
  
  const growthPercentage = currentCapital > 0 
    ? ((monthlyFlow / currentCapital) * 100).toFixed(1)
    : "0.0";

  const absoluteGrowth = Math.abs(monthlyFlow);

  return (
    <Card className={`${className} ${isGrowing ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <h3 className="text-sm font-medium text-gray-600 mb-1">
              Прогноз динамики капитала
            </h3>
            <div className="flex items-center gap-2">
              {isGrowing ? (
                <TrendingUp className="w-6 h-6 text-green-600" />
              ) : (
                <TrendingDown className="w-6 h-6 text-red-600" />
              )}
              <div>
                <p className={`text-xl font-bold ${isGrowing ? 'text-green-700' : 'text-red-700'}`}>
                  {isGrowing ? 'Капитал растёт' : 'Капитал падает'}
                </p>
                <p className="text-sm text-gray-600">
                  {isGrowing ? '+' : '-'}${absoluteGrowth.toLocaleString()}/мес
                  {currentCapital > 0 && ` (${isGrowing ? '+' : '-'}${Math.abs(Number(growthPercentage))}%)`}
                </p>
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500">При текущих:</p>
            <p className="text-sm font-medium text-gray-700">
              Доход: ${income.toLocaleString()}
            </p>
            <p className="text-sm font-medium text-gray-700">
              Расход: ${expenses.toLocaleString()}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
