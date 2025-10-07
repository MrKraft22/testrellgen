import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Edit2, Trash2, Repeat, Calendar, DollarSign, TrendingUp, TrendingDown, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecurringTransactionForm } from "@/components/recurring-transaction-form";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import type { RecurringTransaction, Partner } from "@shared/schema";

export default function RecurringTransactionsPage() {
  const { toast } = useToast();
  const [selectedType, setSelectedType] = useState<"all" | "income" | "expense" | "investment">("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<RecurringTransaction | undefined>(undefined);
  const [selectedPartnerId, setSelectedPartnerId] = useState<number | null>(null);

  // Загрузка partners для формы
  const { data: partners = [] } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  // Загрузка recurring transactions
  const { data: transactions = [], isLoading } = useQuery<RecurringTransaction[]>({
    queryKey: ["/api/planning/recurring-transactions"],
  });

  // Мутация удаления
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/planning/recurring-transactions/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Удалено",
        description: "Повторяющаяся транзакция удалена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/recurring-transactions"] });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось удалить",
        variant: "destructive",
      });
    },
  });

  // Фильтрация транзакций по типу
  const filteredTransactions = transactions.filter(t => 
    selectedType === "all" || t.category === selectedType
  );

  // Группировка по партнёру
  const transactionsByPartner = filteredTransactions.reduce((acc, t) => {
    const partnerId = t.partnerId;
    if (partnerId !== null) {
      if (!acc[partnerId]) {
        acc[partnerId] = [];
      }
      acc[partnerId].push(t);
    }
    return acc;
  }, {} as Record<number, RecurringTransaction[]>);

  const handleAdd = (partnerId?: number) => {
    setEditingTransaction(undefined);
    setSelectedPartnerId(partnerId || partners[0]?.id || null);
    setIsDialogOpen(true);
  };

  const handleEdit = (transaction: RecurringTransaction) => {
    setEditingTransaction(transaction);
    setSelectedPartnerId(transaction.partnerId);
    setIsDialogOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Вы уверены, что хотите удалить эту транзакцию?")) {
      deleteMutation.mutate(id);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "income":
        return <TrendingUp className="w-4 h-4 text-green-600" />;
      case "expense":
        return <TrendingDown className="w-4 h-4 text-red-600" />;
      case "investment":
        return <Target className="w-4 h-4 text-blue-600" />;
      default:
        return <Repeat className="w-4 h-4" />;
    }
  };

  const getCategoryBadge = (category: string) => {
    const variants = {
      income: "bg-green-100 text-green-800 border-green-200",
      expense: "bg-red-100 text-red-800 border-red-200",
      investment: "bg-blue-100 text-blue-800 border-blue-200",
    };
    const labels = {
      income: "Доход",
      expense: "Расход",
      investment: "Инвестиция",
    };
    return (
      <Badge className={variants[category as keyof typeof variants]}>
        {labels[category as keyof typeof labels]}
      </Badge>
    );
  };

  const getFrequencyText = (type: string, frequency: number) => {
    const types = {
      monthly: frequency === 1 ? "Ежемесячно" : `Раз в ${frequency} месяцев`,
      weekly: frequency === 1 ? "Еженедельно" : `Раз в ${frequency} недель`,
      yearly: frequency === 1 ? "Ежегодно" : `Раз в ${frequency} лет`,
      custom: `Каждые ${frequency} дней`,
    };
    return types[type as keyof typeof types] || type;
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center">Загрузка...</div>
      </div>
    );
  }

  const currentPartner = partners.find(p => p.color === "blue") || partners[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Repeat className="w-8 h-8 text-blue-600" />
              Повторяющиеся транзакции
            </h1>
            <p className="text-gray-600 mt-2">
              Управляйте регулярными доходами и расходами (зарплата, дивиденды, подписки)
            </p>
          </div>
          <Button 
            onClick={() => handleAdd()}
            className="bg-gradient-to-r from-blue-600 to-purple-600"
            data-testid="button-add-recurring"
          >
            <Plus className="w-4 h-4 mr-2" />
            Добавить
          </Button>
        </div>
      </div>

      {/* Фильтры */}
      <Tabs value={selectedType} onValueChange={(v) => setSelectedType(v as any)} className="mb-6">
        <TabsList>
          <TabsTrigger value="all" data-testid="filter-all">Все</TabsTrigger>
          <TabsTrigger value="income" data-testid="filter-income">Доходы</TabsTrigger>
          <TabsTrigger value="expense" data-testid="filter-expense">Расходы</TabsTrigger>
          <TabsTrigger value="investment" data-testid="filter-investment">Инвестиции</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Список транзакций */}
      {filteredTransactions.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Repeat className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Нет повторяющихся транзакций
            </h3>
            <p className="text-gray-600 mb-4">
              Добавьте регулярные доходы или расходы для автоматического учёта
            </p>
            <Button onClick={() => handleAdd()} variant="outline" data-testid="button-create-first">
              <Plus className="w-4 h-4 mr-2" />
              Создать первую транзакцию
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {partners.map(partner => {
            const partnerTransactions = transactionsByPartner[partner.id] || [];
            if (partnerTransactions.length === 0) return null;

            return (
              <Card key={partner.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      partner.color === "blue" ? "bg-blue-100" : "bg-pink-100"
                    }`}>
                      <span className={`font-bold ${
                        partner.color === "blue" ? "text-blue-600" : "text-pink-600"
                      }`}>
                        {partner.name[0].toUpperCase()}
                      </span>
                    </div>
                    {partner.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {partnerTransactions.map((transaction) => (
                      <div
                        key={transaction.id}
                        className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        data-testid={`recurring-transaction-${transaction.id}`}
                      >
                        <div className="flex items-center gap-4 flex-1">
                          <div className="flex-shrink-0">
                            {getCategoryIcon(transaction.category)}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-gray-900">
                                {transaction.title}
                              </span>
                              {getCategoryBadge(transaction.category)}
                              {!transaction.isActive && (
                                <Badge variant="outline" className="bg-gray-100">
                                  Неактивна
                                </Badge>
                              )}
                            </div>
                            {transaction.description && (
                              <p className="text-sm text-gray-600 mb-1">
                                {transaction.description}
                              </p>
                            )}
                            <div className="flex items-center gap-4 text-sm text-gray-500">
                              <span className="flex items-center gap-1">
                                <Repeat className="w-3 h-3" />
                                {getFrequencyText(transaction.type, transaction.frequency || 1)}
                              </span>
                              {transaction.dayOfMonth && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {transaction.dayOfMonth}-го числа
                                </span>
                              )}
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                Следующая: {format(new Date(transaction.nextOccurrence), "dd MMM yyyy", { locale: ru })}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className={`text-lg font-bold ${
                              transaction.category === "income" ? "text-green-600" : "text-red-600"
                            }`}>
                              {transaction.category === "income" ? "+" : "-"}${Number(transaction.amount).toLocaleString()}
                            </div>
                            {transaction.originalCurrency && transaction.originalCurrency !== "USD" && (
                              <div className="text-xs text-gray-500">
                                {Number(transaction.originalAmount).toLocaleString()} {transaction.originalCurrency}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(transaction)}
                            data-testid={`button-edit-${transaction.id}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(transaction.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            data-testid={`button-delete-${transaction.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Диалог создания/редактирования */}
      {selectedPartnerId && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingTransaction ? "Редактировать транзакцию" : "Новая повторяющаяся транзакция"}
              </DialogTitle>
            </DialogHeader>
            <RecurringTransactionForm
              partner={partners.find(p => p.id === selectedPartnerId)!}
              transaction={editingTransaction}
              onClose={() => {
                setIsDialogOpen(false);
                setEditingTransaction(undefined);
                setSelectedPartnerId(null);
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
