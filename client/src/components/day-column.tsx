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
  onConfirmTransaction: (id: number) => void;
  onRejectTransaction: (id: number) => void;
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
  onConfirmTransaction,
  onRejectTransaction,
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
    <div 
      className={`calendar-day-column h-[500px] border-r border-gray-200 dark:border-gray-700 flex flex-col ${
        isWeekend ? 'weekend-column' : ''
      } ${
        isToday ? 'today-column' : ''
      }`} 
      style={{
        boxSizing: 'border-box',
        ...(isToday ? {
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.25) 0%, rgba(59, 130, 246, 0.15) 100%)',
          border: '2px solid rgba(59, 130, 246, 0.6)',
          borderRadius: '12px',
          transform: 'scale(1.05)',
          boxShadow: '0 8px 24px rgba(59, 130, 246, 0.3)',
          position: 'relative',
          zIndex: 2,
          transition: 'all 0.3s ease',
          marginLeft: '4px',
          marginRight: '4px'
        } : {})
      }} 
      data-testid={`day-column-${date}`}
      data-is-today={isToday ? 'true' : 'false'}>
      
      {/* ЕДИНАЯ скроллируемая область с sticky заголовком внутри */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {/* Sticky заголовок дня ВНУТРИ скролла */}
        <div className="calendar-day-header day-header bg-background border-b border-gray-100 dark:border-gray-800 p-3">
          {/* Дата и день недели */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold leading-tight">{day}</span>
              <span className={`text-sm font-medium ${isWeekend ? 'text-red-500' : 'text-gray-500'}`}>{weekday}</span>
            </div>
            {/* Быстрые кнопки добавления */}
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2 text-green-600 border-green-200 hover:bg-green-50 hover:border-green-300 dark:border-green-800 dark:hover:bg-green-950"
                onClick={() => onAddTransaction(date, 'income')}
                data-testid={`quick-add-income-${date}`}
              >
                <Plus className="h-3 w-3 mr-1" />
                <span className="text-xs">Доход</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2 text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300 dark:border-red-800 dark:hover:bg-red-950"
                onClick={() => onAddTransaction(date, 'expense')}
                data-testid={`quick-add-expense-${date}`}
              >
                <Plus className="h-3 w-3 mr-1" />
                <span className="text-xs">Расход</span>
              </Button>
            </div>
          </div>
          
          {/* Суммы доходов и расходов */}
          <div className="grid grid-cols-2 gap-2 text-xs mb-2">
            <div className="flex items-center gap-1">
              <span className="text-green-600">💰</span>
              <span className="text-green-600 font-medium">${totalIncome > 0 ? totalIncome.toLocaleString('en-US') : '0'}</span>
            </div>
            <div className="flex items-center justify-end gap-1">
              <span className="text-red-600">💳</span>
              <span className="text-red-600 font-medium">${totalExpense > 0 ? totalExpense.toLocaleString('en-US') : '0'}</span>
            </div>
          </div>
          
          {/* Баланс, если не ноль */}
          {balance !== 0 && (
            <div className="text-sm font-semibold text-center py-1 px-2 rounded-md mt-1 ${balance > 0 ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'}">
              {balance > 0 ? "+" : ""}${Math.abs(balance).toLocaleString('en-US')}
            </div>
          )}
        </div>

        {/* Контент с транзакциями в два столбца */}
        <div className="px-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            {/* Левая колонка - Приходы */}
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-2 px-1">
                <h4 className="text-xs font-semibold text-green-600 flex items-center gap-1">
                  <span>💰</span>
                  <span>Приходы</span>
                </h4>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-green-600 hover:bg-green-50 dark:hover:bg-green-950 transition-colors"
                  onClick={() => onAddTransaction(date, 'income')}
                  data-testid={`button-add-income-${date}`}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {incomeTransactions.map((transaction) => (
                  <TransactionCard
                    key={transaction.id}
                    transaction={transaction}
                    color="green"
                    onEdit={() => onEditTransaction(transaction)}
                    onDelete={() => onDeleteTransaction(transaction.id)}
                    onConfirm={() => onConfirmTransaction(transaction.id)}
                    onReject={() => onRejectTransaction(transaction.id)}
                  />
                ))}
                {incomeTransactions.length === 0 && (
                  <div className="text-xs text-gray-400 text-center py-2 italic">Нет доходов</div>
                )}
              </div>
            </div>

            {/* Правая колонка - Расходы */}
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-2 px-1">
                <h4 className="text-xs font-semibold text-red-600 flex items-center gap-1">
                  <span>💳</span>
                  <span>Расходы</span>
                </h4>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-red-600 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                  onClick={() => onAddTransaction(date, 'expense')}
                  data-testid={`button-add-expense-${date}`}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {expenseTransactions.map((transaction) => (
                  <TransactionCard
                    key={transaction.id}
                    transaction={transaction}
                    color="red"
                    onEdit={() => onEditTransaction(transaction)}
                    onDelete={() => onDeleteTransaction(transaction.id)}
                    onConfirm={() => onConfirmTransaction(transaction.id)}
                    onReject={() => onRejectTransaction(transaction.id)}
                  />
                ))}
                {expenseTransactions.length === 0 && (
                  <div className="text-xs text-gray-400 text-center py-2 italic">Нет расходов</div>
                )}
              </div>
            </div>
          </div>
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
  onConfirm?: () => void;
  onReject?: () => void;
}

function TransactionCard({ transaction, color, onEdit, onDelete, onConfirm, onReject }: TransactionCardProps) {
  const [showActions, setShowActions] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  
  // Определяем статус транзакции
  const status = transaction.status || 'pending';
  const isPending = status === 'pending';
  const isConfirmed = status === 'confirmed';
  const isRejected = status === 'rejected';

  return (
    <Card 
      className={`p-3 cursor-pointer transaction-card border-0 rounded-lg transition-all duration-300 ${
        // Базовый цвет зависит от типа транзакции
        color === 'green' 
          ? 'income-card bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/50 dark:to-green-900/30 border-l-4 border-l-green-400' 
          : 'expense-card bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/30 border-l-4 border-l-red-400'
      } ${
        // Дополнительная стилизация в зависимости от статуса
        isConfirmed ? 'ring-2 ring-green-300 dark:ring-green-600' : 
        isRejected ? 'opacity-50 ring-2 ring-red-300 dark:ring-red-600' : 
        isPending ? 'ring-2 ring-yellow-300 dark:ring-yellow-600' : ''
      }`}
      style={{
        transform: isHovered ? 'scale(1.05)' : 'scale(1)',
        boxShadow: isHovered 
          ? '0 10px 25px rgba(0, 0, 0, 0.15), 0 4px 10px rgba(0, 0, 0, 0.1)' 
          : '0 1px 3px rgba(0, 0, 0, 0.1)',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
      }}
      onMouseEnter={() => {
        setShowActions(true);
        setIsHovered(true);
      }}
      onMouseLeave={() => {
        setShowActions(false);
        setIsHovered(false);
      }}
      data-testid={`transaction-card-${transaction.id}`}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${
              color === 'green' ? 'bg-green-500' : 'bg-red-500'
            }`}></div>
            <span className={`text-sm font-bold ${
              color === 'green' ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'
            }`}>
              ${parseFloat(transaction.amount || "0").toLocaleString('en-US')}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {/* Статус индикатор */}
            <div className="flex items-center gap-1 mr-2">
              {isConfirmed && <span className="text-xs">✅</span>}
              {isRejected && <span className="text-xs">❌</span>}
              {isPending && <span className="text-xs">⏳</span>}
            </div>
            
            {/* Кнопки подтверждения для pending транзакций */}
            {isPending && (showActions || true) && onConfirm && onReject && (
              <div className="flex gap-1 mr-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 w-5 p-0 text-green-600 hover:text-green-800 hover:bg-green-100/80 dark:hover:bg-green-900/80 rounded-full"
                  onClick={(e) => {
                    e.stopPropagation();
                    onConfirm();
                  }}
                  data-testid={`button-confirm-transaction-${transaction.id}`}
                  title="Подтвердить"
                >
                  <span className="text-xs">✅</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 w-5 p-0 text-red-600 hover:text-red-800 hover:bg-red-100/80 dark:hover:bg-red-900/80 rounded-full"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReject();
                  }}
                  data-testid={`button-reject-transaction-${transaction.id}`}
                  title="Отклонить"
                >
                  <span className="text-xs">❌</span>
                </Button>
              </div>
            )}
            
            {/* Кнопки редактирования и удаления */}
            <div className={`action-buttons flex gap-1 flex-shrink-0 transition-opacity duration-200 ${
              showActions ? 'opacity-100' : 'opacity-0'
            }`}>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 hover:bg-white/80 dark:hover:bg-gray-700/80 rounded-full"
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
                className="h-6 w-6 p-0 text-red-600 hover:text-red-800 hover:bg-red-100/80 dark:hover:bg-red-900/80 rounded-full"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                data-testid={`button-delete-transaction-${transaction.id}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </div>
        
        {/* Описание */}
        {transaction.description && (
          <div className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed bg-white/50 dark:bg-gray-800/50 rounded px-2 py-1">
            <div 
              className="truncate" 
              title={transaction.description}
              style={{
                maxWidth: '120px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {transaction.description}
            </div>
          </div>
        )}
        
        {/* Категория */}
        {transaction.category && (
          <div className={`text-xs font-medium px-2 py-1 rounded-full inline-block ${
            color === 'green' 
              ? 'bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200'
              : 'bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200'
          }`}>
            <div 
              className="truncate" 
              title={transaction.category}
              style={{
                maxWidth: '80px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {transaction.category}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}