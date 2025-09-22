import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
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
  selectedMonth: string; // формат "YYYY-MM"
  onMonthChange: (month: string) => void;
}

// Функция для генерации дат месяца
const getMonthDates = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  
  const dates = [];
  for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
    dates.push(new Date(d).toISOString().split('T')[0]);
  }
  return dates;
};

// Функция для форматирования названия месяца
const formatMonthName = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('ru-RU', { 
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
  selectedMonth,
  onMonthChange
}: CalendarTimelineProps) {
  const monthDates = getMonthDates(selectedMonth);
  const groupedTransactions = groupTransactionsByDate(transactions);
  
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
  };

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
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className={`text-${partner.color === 'blue' ? 'blue' : 'pink'}-600`}>
            Персональный бюджет - {partner.name}
          </CardTitle>
          <Button 
            variant="outline" 
            size="sm"
            className={`border-${partner.color === 'blue' ? 'blue' : 'pink'}-300 text-${partner.color === 'blue' ? 'blue' : 'pink'}-600 hover:bg-${partner.color === 'blue' ? 'blue' : 'pink'}-50`}
            onClick={() => onAddTransaction(new Date().toISOString().split('T')[0], 'income')}
            data-testid={`button-add-transaction-${partner.color}`}
          >
            <Plus className="h-4 w-4 mr-2" />
            Добавить запись
          </Button>
        </div>
        
        {/* Навигация по месяцам */}
        <div className="flex justify-between items-center mt-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousMonth}
              data-testid="button-previous-month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h3 className="text-lg font-semibold min-w-[200px] text-center">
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
          
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={goToCurrentMonth}
              data-testid="button-current-month"
            >
              Сегодня
            </Button>
            {/* Итоги за месяц */}
            <div className="text-sm space-x-4">
              <span className="text-green-600">
                Доходы: {monthTotals.income.toLocaleString('ru-RU')}
              </span>
              <span className="text-red-600">
                Расходы: {monthTotals.expense.toLocaleString('ru-RU')}
              </span>
              <span className={`font-medium ${monthTotals.income - monthTotals.expense > 0 ? 'text-green-600' : 'text-red-600'}`}>
                Итого: {monthTotals.income - monthTotals.expense > 0 ? '+' : ''}{(monthTotals.income - monthTotals.expense).toLocaleString('ru-RU')}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        {/* Горизонтальный скролл с днями */}
        <div className="calendar-container">
          <div 
            className="calendar-grid calendar-scroll"
            data-testid="calendar-timeline-scroll"
          >
            {monthDates.map((date) => (
              <DayColumn
                key={date}
                date={date}
                transactions={groupedTransactions[date] || []}
                partner={partner}
                onAddTransaction={onAddTransaction}
                onEditTransaction={onEditTransaction}
                onDeleteTransaction={onDeleteTransaction}
                isWeekend={isWeekend(date)}
                isToday={isToday(date)}
              />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}