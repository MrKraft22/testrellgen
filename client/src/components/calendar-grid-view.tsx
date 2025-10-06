import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CalendarDayCell from "./calendar-day-cell";
import type { DailyTransaction, Partner } from "@shared/schema";

interface CalendarGridViewProps {
  partner: Partner;
  transactions: DailyTransaction[];
  selectedMonth: string; // формат "YYYY-MM"
  onMonthChange: (month: string) => void;
  onDayClick: (date: string) => void;
  onAddTransaction: (date: string, type: 'income' | 'expense') => void;
}

// Функция для генерации дат календарной сетки (включая дни предыдущего и следующего месяца)
const getCalendarDates = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  
  // Находим первый понедельник недели, содержащей первое число месяца
  const startDate = new Date(firstDay);
  const dayOfWeek = firstDay.getDay();
  const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Делаем понедельник началом недели
  startDate.setDate(firstDay.getDate() - daysToSubtract);
  
  // Находим последнее воскресенье недели, содержащей последнее число месяца
  const endDate = new Date(lastDay);
  const endDayOfWeek = lastDay.getDay();
  const daysToAdd = endDayOfWeek === 0 ? 0 : 7 - endDayOfWeek;
  endDate.setDate(lastDay.getDate() + daysToAdd);
  
  const dates = [];
  const current = new Date(startDate);
  while (current <= endDate) {
    dates.push(new Date(current).toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
};

// Функция для группировки дат по неделям
const groupDatesByWeeks = (dates: string[]) => {
  const weeks = [];
  for (let i = 0; i < dates.length; i += 7) {
    weeks.push(dates.slice(i, i + 7));
  }
  return weeks;
};

// Функция для проверки, что дата принадлежит текущему месяцу
const isCurrentMonth = (dateStr: string, monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const date = new Date(dateStr);
  return date.getFullYear() === year && date.getMonth() === month - 1;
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

// Функция для получения дат недели (ПН-ВС) по дате
const getWeekDates = (dateString: string) => {
  const date = new Date(dateString);
  const dayOfWeek = date.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  
  const monday = new Date(date);
  monday.setDate(date.getDate() + mondayOffset);
  
  const dates = [];
  for (let i = 0; i < 7; i++) {
    const current = new Date(monday);
    current.setDate(monday.getDate() + i);
    dates.push(current.toISOString().split('T')[0]);
  }
  return dates;
};

// Функция для форматирования диапазона недели
const formatWeekRange = (dates: string[]) => {
  if (dates.length === 0) return '';
  const firstDate = new Date(dates[0]);
  const lastDate = new Date(dates[dates.length - 1]);
  
  const firstMonth = firstDate.toLocaleDateString('ru-RU', { month: 'short', day: 'numeric' });
  const lastMonth = lastDate.toLocaleDateString('ru-RU', { month: 'short', day: 'numeric', year: 'numeric' });
  
  return `${firstMonth} - ${lastMonth}`;
};

export default function CalendarGridView({
  partner,
  transactions,
  selectedMonth,
  onMonthChange,
  onDayClick,
  onAddTransaction
}: CalendarGridViewProps) {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  
  const calendarDates = getCalendarDates(selectedMonth);
  const weeks = groupDatesByWeeks(calendarDates);
  const weekDates = getWeekDates(selectedDate);
  const groupedTransactions = groupTransactionsByDate(transactions);
  
  // Функции для навигации по месяцам
  const goToPrevMonth = () => {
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
  };
  
  // Функции для навигации по неделям
  const goToPrevWeek = () => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() - 7);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const goToNextWeek = () => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + 7);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const goToCurrentWeek = () => {
    setSelectedDate(new Date().toISOString().split('T')[0]);
  };

  // Названия дней недели
  const weekDays = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];

  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3 sm:p-4 lg:p-6" data-testid="calendar-grid-view">
      {/* Переключатель режимов */}
      <div className="flex items-center justify-between mb-4">
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as 'month' | 'week')} className="w-auto">
          <TabsList className="h-9 sm:h-10">
            <TabsTrigger value="month" className="text-xs sm:text-sm" data-testid="tab-month-view">
              Месяц
            </TabsTrigger>
            <TabsTrigger value="week" className="text-xs sm:text-sm" data-testid="tab-week-view">
              Неделя
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      
      {/* Заголовок с навигацией */}
      <div className="flex items-center justify-between mb-4 sm:mb-6">
        <div className="flex items-center gap-2 sm:gap-4">
          <h3 className="text-base sm:text-xl font-bold text-gray-900 dark:text-gray-100">
            {viewMode === 'month' ? formatMonthName(selectedMonth) : formatWeekRange(weekDates)}
          </h3>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={viewMode === 'month' ? goToPrevMonth : goToPrevWeek}
              data-testid="button-prev-period-calendar"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={viewMode === 'month' ? goToNextMonth : goToNextWeek}
              data-testid="button-next-period-calendar"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <Button
          variant="outline"
          size="sm"
          onClick={viewMode === 'month' ? goToCurrentMonth : goToCurrentWeek}
          data-testid="button-current-period-calendar"
          className="text-xs sm:text-sm"
        >
          Сегодня
        </Button>
      </div>

      {/* Сетка календаря */}
      <div className="space-y-2">
        {/* Заголовки дней недели */}
        <div className="grid grid-cols-7 gap-2 mb-2">
          {weekDays.map((day, index) => (
            <div 
              key={day} 
              className={`
                text-center text-xs sm:text-sm font-medium py-1 sm:py-2 text-gray-600 dark:text-gray-400
                ${index >= 5 ? 'text-orange-600 dark:text-orange-400' : ''}
              `}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Режим месяца - несколько недель */}
        {viewMode === 'month' && (
          <div className="space-y-2">
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} className="grid grid-cols-7 gap-2">
                {week.map((date) => (
                  <CalendarDayCell
                    key={date}
                    date={date}
                    transactions={groupedTransactions[date] || []}
                    partner={partner}
                    isToday={isToday(date)}
                    isWeekend={isWeekend(date)}
                    isCurrentMonth={isCurrentMonth(date, selectedMonth)}
                    onDayClick={onDayClick}
                    onAddTransaction={onAddTransaction}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
        
        {/* Режим недели - одна неделя */}
        {viewMode === 'week' && (
          <div className="grid grid-cols-7 gap-2">
            {weekDates.map((date) => (
              <CalendarDayCell
                key={date}
                date={date}
                transactions={groupedTransactions[date] || []}
                partner={partner}
                isToday={isToday(date)}
                isWeekend={isWeekend(date)}
                isCurrentMonth={true}
                onDayClick={onDayClick}
                onAddTransaction={onAddTransaction}
              />
            ))}
          </div>
        )}
      </div>

      {/* Легенда */}
      <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-center gap-6 text-xs text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-100 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded"></div>
            <span>Сегодня</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-orange-50 dark:bg-orange-950/10 border border-orange-200 dark:border-orange-800 rounded"></div>
            <span>Выходные</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded"></div>
            <span>Есть операции</span>
          </div>
        </div>
      </div>
    </div>
  );
}