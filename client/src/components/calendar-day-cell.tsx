import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import type { DailyTransaction, Partner } from "@shared/schema";

interface CalendarDayCellProps {
  date: string;
  transactions: DailyTransaction[];
  partner: Partner;
  isToday: boolean;
  isWeekend: boolean;
  isCurrentMonth: boolean;
  onDayClick: (date: string) => void;
  onAddTransaction?: (date: string, type: 'income' | 'expense') => void;
}

// Функция для получения дня недели
const getDayOfWeek = (dateStr: string) => {
  const date = new Date(dateStr);
  const days = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
  return days[date.getDay()];
};

// Функция для форматирования дня
const formatDay = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.getDate();
};

// Функция для форматирования суммы
const formatAmount = (amount: number) => {
  if (amount === 0) return '0';
  if (Math.abs(amount) >= 1000) {
    return `${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  }
  return amount.toString();
};

export default function CalendarDayCell({
  date,
  transactions,
  partner,
  isToday,
  isWeekend,
  isCurrentMonth,
  onDayClick,
  onAddTransaction
}: CalendarDayCellProps) {
  // Разделяем транзакции на реальные и планируемые
  const realTransactions = transactions.filter(t => !(t as any).isPlanned);
  const plannedTransactions = transactions.filter(t => (t as any).isPlanned);
  const hasPlanned = plannedTransactions.length > 0;
  const hasReal = realTransactions.length > 0;
  
  // Рассчитываем суммы для реальных транзакций
  const incomeTransactions = realTransactions.filter(t => t.type === 'income');
  const expenseTransactions = realTransactions.filter(t => t.type === 'expense');
  
  const totalIncome = incomeTransactions.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  const totalExpense = expenseTransactions.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  
  // Рассчитываем суммы для планируемых транзакций
  const plannedIncome = plannedTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  const plannedExpense = plannedTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  
  const balance = totalIncome - totalExpense;
  
  const day = formatDay(date);
  const weekday = getDayOfWeek(date);
  const hasTransactions = transactions.length > 0;

  return (
    <Card 
      className={`
        h-16 sm:h-20 lg:h-24 cursor-pointer transition-all duration-200 hover:shadow-md
        ${!isCurrentMonth ? 'opacity-40 bg-gray-50/50 dark:bg-gray-900/20' : ''}
        ${isToday ? 'ring-2 ring-blue-500 bg-blue-50/50 dark:bg-blue-950/20' : ''}
        ${isWeekend && isCurrentMonth ? 'bg-orange-50/30 dark:bg-orange-950/10' : ''}
        ${hasReal ? 'border-green-200 dark:border-green-800' : ''}
        ${hasPlanned && !hasReal ? 'border-dashed border-purple-300 dark:border-purple-700 bg-purple-50/20 dark:bg-purple-950/10' : ''}
      `}
      onClick={() => onDayClick(date)}
      data-testid={`calendar-day-${date}`}
    >
      <CardContent className="p-2 h-full flex flex-col justify-between">
        {/* Верхняя часть - дата */}
        <div className="flex items-center justify-between">
          <div className={`
            text-sm font-medium
            ${isToday ? 'text-blue-600 dark:text-blue-400 font-bold' : ''}
            ${!isCurrentMonth ? 'text-gray-400 dark:text-gray-600' : 'text-gray-700 dark:text-gray-300'}
            ${isWeekend && isCurrentMonth ? 'text-orange-600 dark:text-orange-400' : ''}
          `}>
            {day}
          </div>
          {isToday && (
            <Badge variant="secondary" className="text-xs px-1 py-0 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              Сегодня
            </Badge>
          )}
          {hasPlanned && !isToday && (
            <Badge variant="outline" className="text-xs px-1 py-0 border-purple-300 text-purple-600 dark:border-purple-700 dark:text-purple-400">
              План
            </Badge>
          )}
        </div>

        {/* Средняя часть - суммы */}
        <div className="flex-1 flex flex-col justify-center space-y-1">
          {hasTransactions ? (
            <>
              {/* Реальные доходы */}
              {totalIncome > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-green-600 dark:text-green-400">+{formatAmount(totalIncome)}</span>
                  <span className="text-green-500 text-xs">$</span>
                </div>
              )}
              
              {/* Реальные расходы */}
              {totalExpense > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-red-600 dark:text-red-400">-{formatAmount(totalExpense)}</span>
                  <span className="text-red-500 text-xs">$</span>
                </div>
              )}

              {/* Планируемые доходы */}
              {plannedIncome > 0 && (
                <div className="flex items-center justify-between text-sm opacity-60">
                  <span className="text-purple-600 dark:text-purple-400">+{formatAmount(plannedIncome)}</span>
                  <span className="text-purple-500 text-xs">$ план</span>
                </div>
              )}
              
              {/* Планируемые расходы */}
              {plannedExpense > 0 && (
                <div className="flex items-center justify-between text-sm opacity-60">
                  <span className="text-purple-600 dark:text-purple-400">-{formatAmount(plannedExpense)}</span>
                  <span className="text-purple-500 text-xs">$ план</span>
                </div>
              )}
            </>
          ) : (
            <div className="text-center text-sm text-gray-400 dark:text-gray-600">
              Нет операций
            </div>
          )}
        </div>

        {/* Нижняя часть - итоговый баланс */}
        <div className="flex items-center justify-between">
          {hasTransactions ? (
            <div className={`
              text-sm font-semibold px-2 py-1 rounded-full
              ${balance > 0 
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                : balance < 0 
                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'}
            `}>
              {balance > 0 ? '+' : ''}${formatAmount(Math.abs(balance))}
            </div>
          ) : isCurrentMonth ? (
            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
              <Plus className="h-3 w-3 text-gray-400 hover:text-blue-500" />
            </div>
          ) : null}
          
          {/* Индикатор количества транзакций */}
          {hasTransactions && (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {transactions.length}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}