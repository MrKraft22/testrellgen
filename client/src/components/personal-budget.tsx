import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import CalendarTimeline from "./calendar-timeline";
import CalendarGridView from "./calendar-grid-view";
import TodayDetailView from "./today-detail-view";
import TimelineViewSwitcher, { ViewType } from "./timeline-view-switcher";
import EnhancedStatistics from "./enhanced-statistics";
import { TransactionDetailSkeleton } from "./skeletons";
import CategoryAutocomplete from "./category-autocomplete";
import type { DailyTransaction, Partner } from "@shared/schema";

interface PersonalBudgetProps {
  partner: Partner;
}

interface TransactionFormData {
  date: string;
  type: "income" | "expense";
  amount: string;
  currency: "USD" | "RUB" | "IDR";
  description: string;
  category?: string;
}

// Функция для генерации дат месяца для API запроса
const getMonthDateRange = (monthString: string) => {
  const [year, month] = monthString.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  return {
    startDate: firstDay.toISOString().split('T')[0],
    endDate: lastDay.toISOString().split('T')[0]
  };
};

// Функция для генерации будущих дат из recurring транзакций
const generatePlannedTransactions = (
  recurringTransactions: any[], 
  startDate: string, 
  endDate: string
): DailyTransaction[] => {
  const planned: DailyTransaction[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  recurringTransactions.forEach(recurring => {
    if (!recurring.isActive) return;

    const recStartDate = new Date(recurring.startDate);
    const recEndDate = recurring.endDate ? new Date(recurring.endDate) : null;
    
    // Начинаем с nextOccurrence или startDate
    let current = new Date(recurring.nextOccurrence || recurring.startDate);

    // Генерируем даты в пределах диапазона
    while (current <= end) {
      // Проверяем что дата попадает в диапазон и не раньше startDate
      if (current >= start && current >= recStartDate) {
        // Проверяем endDate recurring транзакции
        if (!recEndDate || current <= recEndDate) {
          planned.push({
            id: `planned-${recurring.id}-${current.toISOString().split('T')[0]}` as any,
            partnerId: recurring.partnerId,
            date: current.toISOString().split('T')[0],
            type: recurring.category === 'income' ? 'income' : 'expense',
            amount: recurring.amount,
            description: recurring.title,
            category: recurring.category,
            status: 'pending' as any,
            isPlanned: true as any, // Флаг для визуального различия
            recurringId: recurring.id as any,
          } as any);
        }
      }

      // Переходим к следующей дате в зависимости от типа повторения
      if (recurring.type === 'daily') {
        current.setDate(current.getDate() + recurring.frequency);
      } else if (recurring.type === 'weekly') {
        current.setDate(current.getDate() + (7 * recurring.frequency));
      } else if (recurring.type === 'monthly') {
        current.setMonth(current.getMonth() + recurring.frequency);
      } else if (recurring.type === 'yearly') {
        current.setFullYear(current.getFullYear() + recurring.frequency);
      } else {
        break; // Неизвестный тип
      }
    }
  });

  return planned;
};

// Функция для генерации запланированных покупок из Future Purchases
const generatePlannedPurchases = (
  futurePurchases: any[], 
  startDate: string, 
  endDate: string
): DailyTransaction[] => {
  const planned: DailyTransaction[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  futurePurchases.forEach(purchase => {
    // Только активные покупки с установленной датой
    if (!purchase.isActive || !purchase.targetDate || purchase.isPurchased) return;

    const targetDate = new Date(purchase.targetDate);
    
    // Проверяем что дата попадает в диапазон
    if (targetDate >= start && targetDate <= end) {
      planned.push({
        id: `purchase-${purchase.id}` as any,
        partnerId: purchase.partnerId,
        date: purchase.targetDate,
        type: 'expense',
        amount: purchase.amount,
        description: `🛒 ${purchase.title}`,
        category: 'planned_purchase',
        status: 'pending' as any,
        isPlanned: true as any,
        isPurchase: true as any, // Специальный флаг для покупок
        purchaseId: purchase.id as any,
      } as any);
    }
  });

  return planned;
};

export default function PersonalBudget({ partner }: PersonalBudgetProps) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  
  const [viewType, setViewType] = useState<ViewType>('calendar');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<DailyTransaction | null>(null);
  const [formData, setFormData] = useState<TransactionFormData>({
    date: new Date().toISOString().split('T')[0],
    type: "income",
    amount: "",
    currency: "USD",
    description: "",
    category: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Получаем диапазон дат для запроса
  const { startDate, endDate } = getMonthDateRange(selectedMonth);

  // Загружаем транзакции для текущего месяца
  const { data: transactions = [], isLoading } = useQuery<DailyTransaction[]>({
    queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`],
  });

  // Загружаем recurring транзакции для генерации планируемых дат
  const { data: recurringTransactions = [] } = useQuery<any[]>({
    queryKey: ['/api/planning/recurring-transactions'],
  });

  // Загружаем Future Purchases для отображения в календаре
  const { data: futurePurchases = [] } = useQuery<any[]>({
    queryKey: ['/api/planning/future-purchases'],
  });

  // Загружаем настройки пользователя для получения preferredCurrency
  const { data: userSettings } = useQuery<any>({
    queryKey: ['/api/settings'],
  });

  // Генерируем планируемые транзакции из recurring для отображения в календаре
  const plannedTransactions = generatePlannedTransactions(
    recurringTransactions.filter(r => r.partnerId === partner.id),
    startDate,
    endDate
  );

  // Генерируем запланированные покупки для отображения в календаре
  const plannedPurchases = generatePlannedPurchases(
    futurePurchases.filter(p => p.partnerId === partner.id),
    startDate,
    endDate
  );

  // Объединяем реальные, планируемые транзакции и покупки
  const allTransactions = [...transactions, ...plannedTransactions, ...plannedPurchases];

  // Мутация для создания новой транзакции
  const createTransactionMutation = useMutation({
    mutationFn: async (data: TransactionFormData) => {
      await apiRequest("POST", `/api/partners/${partner.id}/transactions`, {
        date: data.date,
        type: data.type,
        amount: parseFloat(data.amount),
        originalCurrency: data.currency,
        description: data.description,
        category: data.category || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`] 
      });
      setIsDialogOpen(false);
      setEditingTransaction(null);
      resetForm();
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

  // Мутация для обновления транзакции
  const updateTransactionMutation = useMutation({
    mutationFn: async (data: TransactionFormData) => {
      if (!editingTransaction) return;
      await apiRequest("PUT", `/api/transactions/${editingTransaction.id}`, {
        date: data.date,
        type: data.type,
        amount: parseFloat(data.amount),
        originalCurrency: data.currency,
        description: data.description,
        category: data.category || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`] 
      });
      setIsDialogOpen(false);
      setEditingTransaction(null);
      resetForm();
      toast({
        title: "Запись обновлена",
        description: "Финансовая запись успешно обновлена.",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить запись. Попробуйте снова.",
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

  // Мутация для подтверждения транзакции  
  const confirmTransactionMutation = useMutation({
    mutationFn: async (transactionId: number) => {
      await apiRequest("PUT", `/api/transactions/${transactionId}`, {
        status: "confirmed"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`] 
      });
      toast({
        title: "✅ Транзакция подтверждена",
        description: "Финансовая запись успешно подтверждена.",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось подтвердить транзакцию. Попробуйте снова.",
        variant: "destructive",
      });
    },
  });

  // Мутация для отклонения транзакции
  const rejectTransactionMutation = useMutation({
    mutationFn: async (transactionId: number) => {
      await apiRequest("PUT", `/api/transactions/${transactionId}`, {
        status: "rejected"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/partners/${partner.id}/transactions?startDate=${startDate}&endDate=${endDate}`] 
      });
      toast({
        title: "❌ Транзакция отклонена",
        description: "Финансовая запись отклонена.",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось отклонить транзакцию. Попробуйте снова.",
        variant: "destructive",
      });
    },
  });

  // Функция сброса формы
  const resetForm = () => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      type: "income",
      amount: "",
      currency: userSettings?.preferredCurrency || "USD",
      description: "",
      category: "",
    });
  };

  // Обработчики событий для CalendarTimeline
  const handleAddTransaction = (date: string, type: 'income' | 'expense') => {
    setFormData({
      date,
      type,
      amount: "",
      currency: userSettings?.preferredCurrency || "USD",
      description: "",
      category: "",
    });
    setEditingTransaction(null);
    setIsDialogOpen(true);
  };

  const handleEditTransaction = (transaction: DailyTransaction) => {
    setFormData({
      date: transaction.date,
      type: transaction.type as "income" | "expense",
      amount: transaction.amount || "",
      currency: "USD", // Транзакции хранятся в USD
      description: transaction.description,
      category: transaction.category || "",
    });
    setEditingTransaction(transaction);
    setIsDialogOpen(true);
  };

  const handleDeleteTransaction = (transactionId: number) => {
    deleteTransactionMutation.mutate(transactionId);
  };

  const handleConfirmTransaction = (transactionId: number) => {
    confirmTransactionMutation.mutate(transactionId);
  };

  const handleRejectTransaction = (transactionId: number) => {
    rejectTransactionMutation.mutate(transactionId);
  };

  // Обработчик изменения валюты с сохранением в настройках
  const handleCurrencyChange = async (currency: "USD" | "RUB" | "IDR") => {
    setFormData({ ...formData, currency });
    
    // Сохраняем preferredCurrency в настройках пользователя
    try {
      await apiRequest("PUT", "/api/settings", {
        preferredCurrency: currency,
      });
      // Инвалидируем кеш настроек чтобы подтянуть новое значение
      queryClient.invalidateQueries({ 
        queryKey: ['/api/settings'] 
      });
    } catch (error) {
      console.error("Failed to save currency preference:", error);
    }
  };

  const handleMonthChange = (month: string) => {
    setSelectedMonth(month);
  };

  const handleViewChange = (view: ViewType) => {
    setViewType(view);
  };

  const handleDayClick = (date: string) => {
    // При клике на день в календаре, переключаемся на список и перемещаемся к этому дню
    const [year, month] = date.split('-');
    const monthString = `${year}-${month.padStart(2, '0')}`;
    setSelectedMonth(monthString);
    setViewType('list');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingTransaction) {
      updateTransactionMutation.mutate(formData);
    } else {
      createTransactionMutation.mutate(formData);
    }
  };

  // Получаем транзакции на сегодня (только реальные, без планируемых)
  const today = new Date().toISOString().split('T')[0];
  const todayTransactions = transactions.filter(t => t.date === today);

  if (isLoading) {
    return <TransactionDetailSkeleton />;
  }

  return (
    <>
      <div className="space-y-6">
        {/* Секция сегодняшнего дня */}
        <TodayDetailView
          partner={partner}
          todayTransactions={todayTransactions}
          onAddTransaction={handleAddTransaction}
          onEditTransaction={handleEditTransaction}
          onDeleteTransaction={handleDeleteTransaction}
        />

        {/* Секция таймлайна с переключателем видов */}
        <div className="space-y-4">
          {/* Заголовок с переключателем видов */}
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">
              История операций
            </h3>
            <TimelineViewSwitcher
              currentView={viewType}
              onViewChange={handleViewChange}
            />
          </div>

          {/* Контент в зависимости от выбранного вида */}
          {viewType === 'list' ? (
            <CalendarTimeline
              partner={partner}
              transactions={allTransactions}
              selectedMonth={selectedMonth}
              onAddTransaction={handleAddTransaction}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onConfirmTransaction={handleConfirmTransaction}
              onRejectTransaction={handleRejectTransaction}
              onMonthChange={handleMonthChange}
            />
          ) : (
            <CalendarGridView
              partner={partner}
              transactions={allTransactions}
              selectedMonth={selectedMonth}
              onMonthChange={handleMonthChange}
              onDayClick={handleDayClick}
              onAddTransaction={handleAddTransaction}
            />
          )}
        </div>

        {/* Секция расширенной статистики */}
        <EnhancedStatistics partner={partner} />
      </div>

      {/* Диалог добавления/редактирования транзакции */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingTransaction ? 'Редактировать запись' : 'Добавить финансовую запись'}
            </DialogTitle>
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
              <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value as "income" | "expense" })}>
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
              <Label htmlFor="currency">Валюта</Label>
              <Select value={formData.currency} onValueChange={handleCurrencyChange}>
                <SelectTrigger data-testid="select-transaction-currency" className="h-11 sm:h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">💵 USD - Доллары</SelectItem>
                  <SelectItem value="RUB">₽ RUB - Рубли</SelectItem>
                  <SelectItem value="IDR">💴 IDR - Рупии</SelectItem>
                </SelectContent>
              </Select>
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
              <CategoryAutocomplete
                value={formData.category || ''}
                onChange={(value) => setFormData({ ...formData, category: value })}
                transactionDescription={formData.description}
                transactionType={formData.type}
                partnerId={partner.id}
                placeholder="Выберите или введите категорию"
                disabled={createTransactionMutation.isPending || updateTransactionMutation.isPending}
              />
            </div>
            <Button 
              type="submit" 
              disabled={createTransactionMutation.isPending || updateTransactionMutation.isPending}
              className="w-full"
              data-testid="button-save-transaction"
            >
              <Save className="h-4 w-4 mr-2" />
              {(createTransactionMutation.isPending || updateTransactionMutation.isPending) ? "Сохранение..." : (editingTransaction ? "Обновить" : "Сохранить")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}