import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import type { DailyTransaction, Partner } from "@shared/schema";

interface TodayDetailViewProps {
  partner: Partner;
  todayTransactions: DailyTransaction[];
  onAddTransaction: (date: string, type: 'income' | 'expense') => void;
  onEditTransaction: (transaction: DailyTransaction) => void;
  onDeleteTransaction: (id: number) => void;
}

// Функция для группировки транзакций по категориям
const groupTransactionsByCategory = (transactions: DailyTransaction[]) => {
  return transactions.reduce((acc, transaction) => {
    const category = transaction.category || 'Без категории';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(transaction);
    return acc;
  }, {} as Record<string, DailyTransaction[]>);
};

// Компонент сводки по доходам/расходам
function TodayTransactionSummary({ 
  transactions, 
  partner, 
  onAddTransaction 
}: { 
  transactions: DailyTransaction[], 
  partner: Partner,
  onAddTransaction: (date: string, type: 'income' | 'expense') => void
}) {
  const today = new Date().toISOString().split('T')[0];
  
  // Рассчитываем суммы
  const incomeTransactions = transactions.filter(t => t.type === 'income');
  const expenseTransactions = transactions.filter(t => t.type === 'expense');
  
  const totalIncome = incomeTransactions.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  const totalExpense = expenseTransactions.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
  const balance = totalIncome - totalExpense;

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('en-US').format(amount);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Сегодня - {new Date().toLocaleDateString('en-US', { 
            day: 'numeric', 
            month: 'long', 
            weekday: 'long' 
          })}
        </h3>
        <div className="flex gap-2">
          <Button 
            size="sm" 
            variant="outline" 
            className="text-green-600 border-green-200 hover:bg-green-50"
            onClick={() => onAddTransaction(today, 'income')}
            data-testid="button-add-income-today"
          >
            <Plus className="h-4 w-4 mr-1" />
            Доход
          </Button>
          <Button 
            size="sm" 
            variant="outline" 
            className="text-red-600 border-red-200 hover:bg-red-50"
            onClick={() => onAddTransaction(today, 'expense')}
            data-testid="button-add-expense-today"
          >
            <Plus className="h-4 w-4 mr-1" />
            Расход
          </Button>
        </div>
      </div>

      {/* Карточки с суммами */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Доходы */}
        <Card className="border-green-200 bg-green-50/50 dark:bg-green-950/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-700 dark:text-green-300 font-medium">Доходы</p>
                <p className="text-2xl font-bold text-green-800 dark:text-green-200">
                  +${formatAmount(totalIncome)}
                </p>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                  {incomeTransactions.length} {incomeTransactions.length === 1 ? 'операция' : 'операций'}
                </p>
              </div>
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-full">
                <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Расходы */}
        <Card className="border-red-200 bg-red-50/50 dark:bg-red-950/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-700 dark:text-red-300 font-medium">Расходы</p>
                <p className="text-2xl font-bold text-red-800 dark:text-red-200">
                  -${formatAmount(totalExpense)}
                </p>
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                  {expenseTransactions.length} {expenseTransactions.length === 1 ? 'операция' : 'операций'}
                </p>
              </div>
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-full">
                <TrendingDown className="h-5 w-5 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Баланс */}
        <Card className={`border-2 ${balance >= 0 
          ? 'border-green-300 bg-green-50/50 dark:bg-green-950/20' 
          : 'border-red-300 bg-red-50/50 dark:bg-red-950/20'}`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm font-medium ${balance >= 0 
                  ? 'text-green-700 dark:text-green-300' 
                  : 'text-red-700 dark:text-red-300'}`}>
                  Итого за день
                </p>
                <p className={`text-2xl font-bold ${balance >= 0 
                  ? 'text-green-800 dark:text-green-200' 
                  : 'text-red-800 dark:text-red-200'}`}>
                  {balance >= 0 ? '+' : ''}${formatAmount(Math.abs(balance))}
                </p>
                <p className={`text-xs mt-1 ${balance >= 0 
                  ? 'text-green-600 dark:text-green-400' 
                  : 'text-red-600 dark:text-red-400'}`}>
                  {balance >= 0 ? 'Прибыль' : 'Убыток'}
                </p>
              </div>
              <div className={`p-2 rounded-full ${balance >= 0 
                ? 'bg-green-100 dark:bg-green-900/30' 
                : 'bg-red-100 dark:bg-red-900/30'}`}>
                <DollarSign className={`h-5 w-5 ${balance >= 0 
                  ? 'text-green-600 dark:text-green-400' 
                  : 'text-red-600 dark:text-red-400'}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Компонент детализации транзакций
function TodayTransactionDetails({ 
  transactions, 
  onEditTransaction, 
  onDeleteTransaction 
}: { 
  transactions: DailyTransaction[], 
  onEditTransaction: (transaction: DailyTransaction) => void,
  onDeleteTransaction: (id: number) => void 
}) {
  const groupedByCategory = groupTransactionsByCategory(transactions);
  const categories = Object.keys(groupedByCategory).sort();

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('en-US').format(amount);
  };

  if (transactions.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="text-gray-400 dark:text-gray-500">
            <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">Нет операций на сегодня</p>
            <p className="text-sm">Добавьте первую транзакцию, используя кнопки выше</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h4 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
        Детализация транзакций ({transactions.length})
      </h4>
      
      <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
        {categories.map((category) => {
          const categoryTransactions = groupedByCategory[category];
          const categoryTotal = categoryTransactions.reduce((sum, t) => {
            return sum + (t.type === 'income' ? parseFloat(t.amount || "0") : -parseFloat(t.amount || "0"));
          }, 0);

          return (
            <Card key={category} className="border-l-4 border-l-blue-400">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{category}</CardTitle>
                  <Badge variant={categoryTotal >= 0 ? "default" : "destructive"} className="text-xs">
                    {categoryTotal >= 0 ? '+' : ''}${formatAmount(Math.abs(categoryTotal))}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2">
                  {categoryTransactions.map((transaction) => (
                    <div 
                      key={transaction.id} 
                      className={`flex items-center justify-between p-3 rounded-lg border-0 shadow-sm cursor-pointer transition-all duration-300 hover:shadow-lg hover:scale-105 ${
                        transaction.type === 'income'
                          ? 'bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/50 dark:to-green-900/30 border-l-4 border-l-green-400'
                          : 'bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/30 border-l-4 border-l-red-400'
                      }`}
                      onClick={() => onEditTransaction(transaction)}
                      data-testid={`transaction-item-${transaction.id}`}
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <div className={`w-3 h-3 rounded-full ${
                          transaction.type === 'income' ? 'bg-green-500' : 'bg-red-500'
                        }`}></div>
                        <div className="flex-1">
                          <p className={`font-medium text-sm ${
                            transaction.type === 'income'
                              ? 'text-green-800 dark:text-green-300'
                              : 'text-red-800 dark:text-red-300'
                          }`}>
                            {transaction.description}
                          </p>
                          {transaction.category && (
                            <div className={`inline-block mt-1 text-xs font-medium px-2 py-1 rounded-full ${
                              transaction.type === 'income'
                                ? 'bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200'
                                : 'bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200'
                            }`}>
                              {transaction.category}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-lg ${
                          transaction.type === 'income' 
                            ? 'text-green-800 dark:text-green-300' 
                            : 'text-red-800 dark:text-red-300'
                        }`}>
                          {transaction.type === 'income' ? '+' : '-'}
                          ${formatAmount(parseFloat(transaction.amount || "0"))}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// Основной компонент
export default function TodayDetailView({
  partner,
  todayTransactions,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction
}: TodayDetailViewProps) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-6" data-testid="today-detail-view">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Левая часть - Сводка */}
        <div>
          <TodayTransactionSummary 
            transactions={todayTransactions}
            partner={partner}
            onAddTransaction={onAddTransaction}
          />
        </div>

        {/* Правая часть - Детализация */}
        <div>
          <TodayTransactionDetails 
            transactions={todayTransactions}
            onEditTransaction={onEditTransaction}
            onDeleteTransaction={onDeleteTransaction}
          />
        </div>
      </div>
    </div>
  );
}