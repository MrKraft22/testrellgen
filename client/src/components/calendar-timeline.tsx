import { useState, useEffect, useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DayColumn from "./day-column";
import type { DailyTransaction, Partner } from "@shared/schema";

interface CalendarTimelineProps {
  partner: Partner;
  transactions: DailyTransaction[];
  onAddTransaction: (date: string, type: 'income' | 'expense') => void;
  onEditTransaction: (transaction: DailyTransaction) => void;
  onDeleteTransaction: (id: number) => void;
  onConfirmTransaction: (id: number) => void;
  onRejectTransaction: (id: number) => void;
  selectedMonth: string; // формат "YYYY-MM"
  onMonthChange: (month: string) => void;
}

// Функция для генерации дат месяца
const getMonthDates = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  
  const dates = [];
  for (let date = 1; date <= lastDay.getDate(); date++) {
    const currentDate = new Date(year, month - 1, date);
    dates.push(currentDate.toISOString().split('T')[0]);
  }
  return dates;
};

// Функция для форматирования названия месяца
const formatMonthName = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { 
    month: 'long', 
    year: 'numeric' 
  });
};

// Функция для проверки выходного дня
const isWeekend = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.getDay() === 0 || date.getDay() === 6;
};

// Функция для проверки сегодняшнего дня
const isToday = (dateStr: string) => {
  const today = new Date().toISOString().split('T')[0];
  return dateStr === today;
};

// Функция для группировки транзакций по датам
const groupTransactionsByDate = (transactions: DailyTransaction[]) => {
  return transactions.reduce((acc, transaction) => {
    const date = transaction.date;
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(transaction);
    return acc;
  }, {} as Record<string, DailyTransaction[]>);
};

export default function CalendarTimeline({
  partner,
  transactions,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onConfirmTransaction,
  onRejectTransaction,
  selectedMonth,
  onMonthChange
}: CalendarTimelineProps) {
  const monthDates = getMonthDates(selectedMonth);
  const groupedTransactions = groupTransactionsByDate(transactions);
  const [autoScrolled, setAutoScrolled] = useState(false);
  
  // Состояние для навигации по 3 дням
  const [currentDayIndex, setCurrentDayIndex] = useState(0);
  const [showFullMonth, setShowFullMonth] = useState(false);
  
  // Функции для навигации по месяцам
  const goToPreviousMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const prevDate = new Date(year, month - 2, 1);
    const newMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    onMonthChange(newMonth);
  };

  const goToNextMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(year, month, 1);
    const newMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
    onMonthChange(newMonth);
  };

  const goToCurrentMonth = () => {
    const today = new Date();
    const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    onMonthChange(currentMonth);
    setAutoScrolled(false); // Разрешить автоскролл к сегодняшнему дню
  };

  // Перейти к сегодняшнему дню в новом дизайне
  const goToToday = () => {
    const today = new Date().toISOString().split('T')[0];
    const todayIndex = monthDates.indexOf(today);
    if (todayIndex >= 0) {
      // Позиционируем так, чтобы сегодняшний день был виден
      setCurrentDayIndex(Math.max(0, todayIndex));
    }
  };

  // Навигация по 3 дням
  const goToPreviousThreeDays = () => {
    setCurrentDayIndex(prev => Math.max(0, prev - 3));
  };

  const goToNextThreeDays = () => {
    setCurrentDayIndex(prev => Math.min(monthDates.length - 3, prev + 3));
  };

  // Получить текущие дни для отображения (3 или все)
  const getVisibleDays = () => {
    if (showFullMonth) {
      return monthDates;
    }
    return monthDates.slice(currentDayIndex, currentDayIndex + 3);
  };








  // Авто-позиционирование на сегодняшний день
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const todayMonth = today.substring(0, 7);
    
    if (selectedMonth === todayMonth && !autoScrolled) {
      const todayIndex = monthDates.indexOf(today);
      if (todayIndex >= 0) {
        // Позиционируем так, чтобы сегодняшний день был в начале группы из 3 дней
        setCurrentDayIndex(Math.max(0, todayIndex));
        setAutoScrolled(true);
      }
    }
  }, [selectedMonth, monthDates, autoScrolled]);


  // Расчет общих сумм за месяц
  const monthTotals = transactions.reduce((acc, transaction) => {
    if (transaction.type === 'income') {
      acc.income += parseFloat(transaction.amount || "0");
    } else {
      acc.expense += parseFloat(transaction.amount || "0");
    }
    return acc;
  }, { income: 0, expense: 0 });

  return (
    <Card className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
      <CardHeader className="pb-4">
        {/* Навигация по месяцам */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousMonth}
              data-testid="button-previous-month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h3 className="text-lg font-semibold min-w-[200px] text-center text-gray-900 dark:text-gray-100">
              {formatMonthName(selectedMonth)}
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={goToNextMonth}
              data-testid="button-next-month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={goToCurrentMonth}
              data-testid="button-current-month"
            >
              Сегодня
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={goToToday}
              disabled={!monthDates.includes(new Date().toISOString().split('T')[0])}
              data-testid="button-scroll-to-today"
              title="Перейти к сегодняшнему дню"
            >
              <Target className="h-4 w-4" />
            </Button>
            
            {/* Итоги за месяц */}
            <div className="hidden md:flex text-sm space-x-4 ml-4 px-3 py-1 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <span className="text-green-600 dark:text-green-400">
                +${monthTotals.income.toLocaleString('en-US')}
              </span>
              <span className="text-red-600 dark:text-red-400">
                -${monthTotals.expense.toLocaleString('en-US')}
              </span>
              <span className={`font-medium ${
                monthTotals.income - monthTotals.expense > 0 
                  ? 'text-green-600 dark:text-green-400' 
                  : 'text-red-600 dark:text-red-400'
              }`}>
                {monthTotals.income - monthTotals.expense > 0 ? '+' : ''}${Math.abs(monthTotals.income - monthTotals.expense).toLocaleString('en-US')}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="px-6 pt-0">
        {/* Итоги за месяц для мобильных */}
        <div className="md:hidden mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <div className="flex justify-between text-sm">
            <span className="text-green-600 dark:text-green-400">
              Доходы: +${monthTotals.income.toLocaleString('en-US')}
            </span>
            <span className="text-red-600 dark:text-red-400">
              Расходы: -${monthTotals.expense.toLocaleString('en-US')}
            </span>
            <span className={`font-medium ${
              monthTotals.income - monthTotals.expense > 0 
                ? 'text-green-600 dark:text-green-400' 
                : 'text-red-600 dark:text-red-400'
            }`}>
              Итого: {monthTotals.income - monthTotals.expense > 0 ? '+' : ''}${Math.abs(monthTotals.income - monthTotals.expense).toLocaleString('en-US')}
            </span>
          </div>
        </div>
        
        {/* Навигация по дням */}
        <div className="mb-3 px-2 flex items-center justify-between">
          {!showFullMonth && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={goToPreviousThreeDays}
                disabled={currentDayIndex === 0}
                data-testid="button-previous-three-days"
              >
                <ChevronLeft className="h-4 w-4" />
                Предыдущие
              </Button>
              
              <div className="text-sm text-gray-600 dark:text-gray-300">
                Дни {currentDayIndex + 1}-{Math.min(currentDayIndex + 3, monthDates.length)} из {monthDates.length}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={goToNextThreeDays}
                disabled={currentDayIndex + 3 >= monthDates.length}
                data-testid="button-next-three-days"
              >
                Следующие
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}
          
          {showFullMonth && (
            <div className="text-sm text-gray-600 dark:text-gray-300 mx-auto">
              Показаны все {monthDates.length} дней месяца
            </div>
          )}
          
          <div className="ml-auto">
            <Button
              variant={showFullMonth ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFullMonth(!showFullMonth)}
              data-testid="button-toggle-full-month"
              className="whitespace-nowrap"
            >
              {showFullMonth ? "3 дня" : "Весь месяц"}
            </Button>
          </div>
        </div>
        
        {/* Отображение дней */}
        <div className={showFullMonth 
          ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" 
          : "flex flex-col md:flex-row gap-4 md:justify-center"
        }>
          {getVisibleDays().map((date) => (
            <div key={date} className={
              showFullMonth 
                ? "w-full" 
                : "w-full md:flex-1 md:max-w-sm"
            }>
              <DayColumn
                date={date}
                transactions={groupedTransactions[date] || []}
                partner={partner}
                onAddTransaction={onAddTransaction}
                onEditTransaction={onEditTransaction}
                onDeleteTransaction={onDeleteTransaction}
                onConfirmTransaction={onConfirmTransaction}
                onRejectTransaction={onRejectTransaction}
                isWeekend={isWeekend(date)}
                isToday={isToday(date)}
              />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}