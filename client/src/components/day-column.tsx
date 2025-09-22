import { useState } from "react";
import { Plus, Edit3, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { DailyTransaction, Partner } from "@shared/schema";

interface DayColumnProps {
  date: string;
  transactions: DailyTransaction[];
  partner: Partner;
  onAddTransaction: (date: string, type: 'income' | 'expense') => void;
  onEditTransaction: (transaction: DailyTransaction) => void;
  onDeleteTransaction: (id: number) => void;
  isWeekend: boolean;
  isToday: boolean;
}

// Функция для получения дня недели
const getDayOfWeek = (dateStr: string) => {
  const date = new Date(dateStr);
  const days = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
  return days[date.getDay()];
};

// Функция для форматирования даты
const formatDay = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.getDate().toString().padStart(2, '0');
};

export default function DayColumn({
  date,
  transactions,
  partner,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  isWeekend,
  isToday
}: DayColumnProps) {
  // Группируем транзакции по типу
  const incomeTransactions = transactions.filter(t => t.type === 'income');
  const expenseTransactions = transactions.filter(t => t.type === 'expense');
  
  // Рассчитываем суммы
  const totalIncome = incomeTransactions.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  const totalExpense = expenseTransactions.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  const balance = totalIncome - totalExpense;

  const day = formatDay(date);
  const weekday = getDayOfWeek(date);

  return (
    <div className={`min-w-[160px] flex-shrink-0 ${isWeekend ? 'bg-gray-50 dark:bg-gray-900' : ''} ${isToday ? 'ring-2 ring-blue-500' : ''} p-2 border-r border-gray-200 dark:border-gray-700`}>
      {/* Заголовок дня */}
      <div className="text-center mb-3 pb-2 border-b border-gray-200 dark:border-gray-700">
        <div className="text-lg font-bold">{day}</div>
        <div className={`text-xs ${isWeekend ? 'text-red-500' : 'text-gray-500'}`}>{weekday}</div>
        {/* Суммы по дню */}
        <div className="mt-2 space-y-1">
          <div className="text-xs">
            <span className="text-green-600">💰 {totalIncome > 0 ? totalIncome.toLocaleString('ru-RU') : '0'}</span>
          </div>
          <div className="text-xs">
            <span className="text-red-600">💳 {totalExpense > 0 ? totalExpense.toLocaleString('ru-RU') : '0'}</span>
          </div>
          {balance !== 0 && (
            <div className="text-xs font-medium">
              <span className={balance > 0 ? "text-green-600" : "text-red-600"}>
                {balance > 0 ? "+" : ""}{balance.toLocaleString('ru-RU')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Секция доходов */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-medium text-green-600">Приходы</h4>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 text-green-600 hover:bg-green-50"
            onClick={() => onAddTransaction(date, 'income')}
            data-testid={`button-add-income-${date}`}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        <div className="space-y-1 min-h-[40px]">
          {incomeTransactions.map((transaction) => (
            <TransactionCard
              key={transaction.id}
              transaction={transaction}
              color="green"
              onEdit={() => onEditTransaction(transaction)}
              onDelete={() => onDeleteTransaction(transaction.id)}
            />
          ))}
        </div>
      </div>

      {/* Секция расходов */}
      <div className="mb-2">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-medium text-red-600">Расходы</h4>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 text-red-600 hover:bg-red-50"
            onClick={() => onAddTransaction(date, 'expense')}
            data-testid={`button-add-expense-${date}`}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        <div className="space-y-1 min-h-[40px]">
          {expenseTransactions.map((transaction) => (
            <TransactionCard
              key={transaction.id}
              transaction={transaction}
              color="red"
              onEdit={() => onEditTransaction(transaction)}
              onDelete={() => onDeleteTransaction(transaction.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// Компонент карточки транзакции
interface TransactionCardProps {
  transaction: DailyTransaction;
  color: 'green' | 'red';
  onEdit: () => void;
  onDelete: () => void;
}

function TransactionCard({ transaction, color, onEdit, onDelete }: TransactionCardProps) {
  const [showActions, setShowActions] = useState(false);

  return (
    <Card 
      className={`p-2 cursor-pointer transition-all duration-200 hover:shadow-md ${
        color === 'green' 
          ? 'bg-green-50 border-green-200 hover:bg-green-100 dark:bg-green-950 dark:border-green-800' 
          : 'bg-red-50 border-red-200 hover:bg-red-100 dark:bg-red-950 dark:border-red-800'
      }`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      data-testid={`transaction-card-${transaction.id}`}
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className={`text-xs font-medium ${color === 'green' ? 'text-green-700' : 'text-red-700'}`}>
            {parseFloat(transaction.amount || "0").toLocaleString('ru-RU')}
          </span>
          {showActions && (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                data-testid={`button-edit-transaction-${transaction.id}`}
              >
                <Edit3 className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0 text-red-600 hover:text-red-800"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                data-testid={`button-delete-transaction-${transaction.id}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
        <div className="text-xs text-gray-600 dark:text-gray-300 break-words">
          {transaction.description}
        </div>
        {transaction.category && (
          <div className="text-xs text-gray-400 dark:text-gray-500">
            {transaction.category}
          </div>
        )}
      </div>
    </Card>
  );
}