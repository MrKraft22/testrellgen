import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Edit3, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { DailyTransaction, Partner } from "@shared/schema";

interface PersonalBudgetProps {
  partner: Partner;
}

interface TransactionFormData {
  date: string;
  type: "income" | "expense";
  amount: string;
  description: string;
  category?: string;
}

// Функция для генерации дат текущего месяца
const getCurrentMonthDates = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  
  const dates = [];
  for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
    dates.push(new Date(d).toISOString().split('T')[0]);
  }
  return dates;
};

// Функция для форматирования даты
const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('ru-RU', { 
    day: '2-digit', 
    month: '2-digit',
    year: 'numeric'
  });
};

// Функция для получения дня недели
const getDayOfWeek = (dateStr: string) => {
  const date = new Date(dateStr);
  const days = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
  return days[date.getDay()];
};

// Функция для проверки выходного дня
const isWeekend = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.getDay() === 0 || date.getDay() === 6; // 0 = воскресенье, 6 = суббота
};

// Функция для форматирования даты с днем недели
const formatDateWithWeekday = (dateStr: string) => {
  const date = new Date(dateStr);
  const day = date.getDate().toString().padStart(2, '0');
  const weekday = getDayOfWeek(dateStr);
  return { day, weekday };
};

export default function PersonalBudget({ partner }: PersonalBudgetProps) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState<TransactionFormData>({
    date: new Date().toISOString().split('T')[0],
    type: "income",
    amount: "",
    description: "",
    category: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Получаем даты текущего месяца
  const monthDates = getCurrentMonthDates();
  
  // Даты для API запроса (первый и последний день месяца)
  const startDate = monthDates[0];
  const endDate = monthDates[monthDates.length - 1];

  // Загружаем транзакции для текущего месяца
  const { data: transactions = [], isLoading } = useQuery<DailyTransaction[]>({
    queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`],
  });

  // Мутация для создания новой транзакции
  const createTransactionMutation = useMutation({
    mutationFn: async (data: TransactionFormData) => {
      await apiRequest("POST", `/api/partners/${partner.id}/transactions`, {
        date: data.date,
        type: data.type,
        amount: parseFloat(data.amount),
        description: data.description,
        category: data.category || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`] 
      });
      setIsDialogOpen(false);
      setFormData({
        date: new Date().toISOString().split('T')[0],
        type: "income",
        amount: "",
        description: "",
        category: "",
      });
      toast({
        title: "Запись добавлена",
        description: "Финансовая запись успешно добавлена.",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось добавить запись. Попробуйте снова.",
        variant: "destructive",
      });
    },
  });

  // Мутация для удаления транзакции
  const deleteTransactionMutation = useMutation({
    mutationFn: async (transactionId: number) => {
      await apiRequest("DELETE", `/api/transactions/${transactionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`] 
      });
      toast({
        title: "Запись удалена",
        description: "Финансовая запись успешно удалена.",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить запись. Попробуйте снова.",
        variant: "destructive",
      });
    },
  });

  // Группируем транзакции по дате и типу
  const groupedTransactions = transactions.reduce((acc: Record<string, Record<string, DailyTransaction[]>>, transaction: DailyTransaction) => {
    const date = transaction.date;
    const type = transaction.type;
    
    if (!acc[date]) {
      acc[date] = { income: [], expense: [] };
    }
    if (!acc[date][type]) {
      acc[date][type] = [];
    }
    acc[date][type].push(transaction);
    return acc;
  }, {});

  // Обработчик отправки формы
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount || !formData.description) {
      toast({
        title: "Ошибка",
        description: "Пожалуйста, заполните все обязательные поля.",
        variant: "destructive",
      });
      return;
    }
    createTransactionMutation.mutate(formData);
  };

  // Вычисляем итоги по типам
  const totals = monthDates.reduce((acc, date) => {
    const dayTransactions = groupedTransactions[date] || { income: [], expense: [] };
    const dayIncome = dayTransactions.income.reduce((sum: number, t: DailyTransaction) => sum + parseFloat(t.amount || "0"), 0);
    const dayExpenses = dayTransactions.expense.reduce((sum: number, t: DailyTransaction) => sum + parseFloat(t.amount || "0"), 0);
    
    acc.income += dayIncome;
    acc.expense += dayExpenses;
    return acc;
  }, { income: 0, expense: 0 });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className={`text-${partner.color === 'blue' ? 'blue' : 'pink'}-600`}>
            Персональный бюджет - {partner.name}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">Загрузка...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className={`text-${partner.color === 'blue' ? 'blue' : 'pink'}-600`}>
            Персональный бюджет - {partner.name}
          </CardTitle>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button 
                variant="outline" 
                size="sm"
                className={`border-${partner.color === 'blue' ? 'blue' : 'pink'}-300 text-${partner.color === 'blue' ? 'blue' : 'pink'}-600 hover:bg-${partner.color === 'blue' ? 'blue' : 'pink'}-50`}
                data-testid={`button-add-transaction-${partner.color}`}
              >
                <Plus className="h-4 w-4 mr-2" />
                Добавить запись
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Добавить финансовую запись</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="date">Дата</Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                    data-testid="input-transaction-date"
                  />
                </div>
                <div>
                  <Label htmlFor="type">Тип</Label>
                  <Select value={formData.type} onValueChange={(value: "income" | "expense") => setFormData({ ...formData, type: value })}>
                    <SelectTrigger data-testid="select-transaction-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="income">Приход</SelectItem>
                      <SelectItem value="expense">Расход</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="amount">Сумма</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                    data-testid="input-transaction-amount"
                  />
                </div>
                <div>
                  <Label htmlFor="description">Описание</Label>
                  <Input
                    id="description"
                    placeholder="Описание транзакции"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                    data-testid="input-transaction-description"
                  />
                </div>
                <div>
                  <Label htmlFor="category">Категория (опционально)</Label>
                  <Input
                    id="category"
                    placeholder="Категория"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    data-testid="input-transaction-category"
                  />
                </div>
                <Button 
                  type="submit" 
                  disabled={createTransactionMutation.isPending}
                  className="w-full"
                  data-testid="button-save-transaction"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {createTransactionMutation.isPending ? "Сохранение..." : "Сохранить"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-background min-w-[100px]">Тип</TableHead>
                {monthDates.map((date) => {
                  const { day, weekday } = formatDateWithWeekday(date);
                  const weekend = isWeekend(date);
                  return (
                    <TableHead key={date} className={`text-center min-w-[120px] ${weekend ? 'bg-gray-100 dark:bg-gray-800' : ''}`}>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{day}</span>
                        <span className={`text-xs ${weekend ? 'text-red-500' : 'text-gray-500'}`}>{weekday}</span>
                      </div>
                    </TableHead>
                  );
                })}
                <TableHead className="text-center min-w-[100px]">Итого</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {/* Строка приходов */}
              <TableRow>
                <TableCell className="sticky left-0 bg-background font-medium text-green-600">
                  Приходы
                </TableCell>
                {monthDates.map((date) => {
                  const dayIncome = groupedTransactions[date]?.income || [];
                  const total = dayIncome.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
                  const weekend = isWeekend(date);
                  return (
                    <TableCell key={date} className={`text-center ${weekend ? 'bg-gray-100 dark:bg-gray-800' : ''}`}>
                      {dayIncome.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-medium text-green-600">
                            {total.toLocaleString('ru-RU')}
                          </div>
                          {dayIncome.map((transaction) => (
                            <div key={transaction.id} className="text-xs text-gray-500 flex items-center justify-between group">
                              <span>{transaction.description}</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="opacity-0 group-hover:opacity-100 h-4 w-4 p-0"
                                onClick={() => deleteTransactionMutation.mutate(transaction.id)}
                                data-testid={`button-delete-transaction-${transaction.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </TableCell>
                  );
                })}
                <TableCell className="text-center font-medium text-green-600">
                  {totals.income.toLocaleString('ru-RU')}
                </TableCell>
              </TableRow>
              
              {/* Строка расходов */}
              <TableRow>
                <TableCell className="sticky left-0 bg-background font-medium text-red-600">
                  Расходы
                </TableCell>
                {monthDates.map((date) => {
                  const dayExpenses = groupedTransactions[date]?.expense || [];
                  const total = dayExpenses.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
                  const weekend = isWeekend(date);
                  return (
                    <TableCell key={date} className={`text-center ${weekend ? 'bg-gray-100 dark:bg-gray-800' : ''}`}>
                      {dayExpenses.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-medium text-red-600">
                            {total.toLocaleString('ru-RU')}
                          </div>
                          {dayExpenses.map((transaction) => (
                            <div key={transaction.id} className="text-xs text-gray-500 flex items-center justify-between group">
                              <span>{transaction.description}</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="opacity-0 group-hover:opacity-100 h-4 w-4 p-0"
                                onClick={() => deleteTransactionMutation.mutate(transaction.id)}
                                data-testid={`button-delete-transaction-${transaction.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </TableCell>
                  );
                })}
                <TableCell className="text-center font-medium text-red-600">
                  -{totals.expense.toLocaleString('ru-RU')}
                </TableCell>
              </TableRow>
              
              {/* Строка итого */}
              <TableRow className="border-t-2">
                <TableCell className="sticky left-0 bg-background font-bold">
                  Баланс
                </TableCell>
                {monthDates.map((date) => {
                  const dayTransactions = groupedTransactions[date] || { income: [], expense: [] };
                  const dayIncome = dayTransactions.income.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
                  const dayExpenses = dayTransactions.expense.reduce((sum, t) => sum + parseFloat(t.amount || "0"), 0);
                  const balance = dayIncome - dayExpenses;
                  const weekend = isWeekend(date);
                  return (
                    <TableCell key={date} className={`text-center font-medium ${weekend ? 'bg-gray-100 dark:bg-gray-800' : ''}`}>
                      {balance !== 0 && (
                        <span className={balance > 0 ? "text-green-600" : "text-red-600"}>
                          {balance > 0 ? "+" : ""}{balance.toLocaleString('ru-RU')}
                        </span>
                      )}
                    </TableCell>
                  );
                })}
                <TableCell className="text-center font-bold">
                  <span className={totals.income - totals.expense > 0 ? "text-green-600" : "text-red-600"}>
                    {totals.income - totals.expense > 0 ? "+" : ""}{(totals.income - totals.expense).toLocaleString('ru-RU')}
                  </span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}