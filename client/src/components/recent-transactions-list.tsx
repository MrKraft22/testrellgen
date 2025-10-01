import { Check, Edit2, Trash2, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import type { DailyTransaction, RecurringTransaction } from "@shared/schema";

interface RecentTransactionsListProps {
  partnerId: number;
  startDate: string;
  endDate: string;
}

export function RecentTransactionsList({ partnerId, startDate, endDate }: RecentTransactionsListProps) {
  const [activeTab, setActiveTab] = useState<"actual" | "planned">("actual");
  const { toast } = useToast();

  // Fetch actual transactions
  const { data: actualTransactions = [], isLoading: loadingActual } = useQuery<DailyTransaction[]>({
    queryKey: ["/api/partners", partnerId, "transactions", { startDate, endDate }],
    queryFn: async () => {
      const response = await fetch(`/api/partners/${partnerId}/transactions?startDate=${startDate}&endDate=${endDate}`);
      if (!response.ok) throw new Error("Failed to fetch transactions");
      return response.json();
    },
    enabled: !!partnerId,
  });

  // Fetch recurring (planned) transactions
  const { data: recurringTransactions = [], isLoading: loadingPlanned } = useQuery<RecurringTransaction[]>({
    queryKey: ["/api/planning/recurring-transactions"],
  });

  // Filter recurring transactions that are due (nextOccurrence <= today)
  const dueRecurringTransactions = recurringTransactions.filter((tx) => {
    if (!tx.isActive) return false;
    const today = new Date().toISOString().split('T')[0];
    return tx.nextOccurrence <= today;
  });

  // Confirm recurring transaction mutation
  const confirmRecurringMutation = useMutation({
    mutationFn: async (recurringTx: RecurringTransaction) => {
      // Create actual transaction - use recurringTx.type for transaction type
      await apiRequest(`/api/partners/${partnerId}/transactions`, "POST", {
        type: recurringTx.category, // category field contains "income" or "expense"
        amount: Number(recurringTx.amount),
        description: recurringTx.title,
        category: recurringTx.category,
        date: new Date().toISOString().split('T')[0],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners", partnerId, "transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/recurring-transactions"] });
      toast({
        title: "Транзакция подтверждена",
        description: "Запланированная транзакция добавлена в фактические",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось подтвердить транзакцию",
        variant: "destructive",
      });
    },
  });

  // Delete transaction mutation
  const deleteTransactionMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest(`/api/transactions/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners", partnerId, "transactions"] });
      toast({
        title: "Транзакция удалена",
        description: "Транзакция успешно удалена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить транзакцию",
        variant: "destructive",
      });
    },
  });

  // Delete recurring transaction mutation
  const deleteRecurringMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest(`/api/planning/recurring-transactions/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/planning/recurring-transactions"] });
      toast({
        title: "Запланированная транзакция удалена",
        description: "Транзакция успешно удалена из плана",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить запланированную транзакцию",
        variant: "destructive",
      });
    },
  });

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg">Последние транзакции</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "actual" | "planned")}>
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="actual" data-testid="tab-actual-transactions">
              Фактические
              <Badge variant="secondary" className="ml-2">
                {actualTransactions.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="planned" data-testid="tab-planned-transactions">
              Запланированные
              <Badge variant="secondary" className="ml-2">
                {dueRecurringTransactions.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="actual" className="space-y-2">
            {loadingActual ? (
              <div className="text-center py-8 text-gray-500">Загрузка...</div>
            ) : actualTransactions.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Нет фактических транзакций за выбранный период
              </div>
            ) : (
              actualTransactions.slice(0, 10).map((tx) => (
                <div
                  key={tx.id}
                  className={`flex items-center justify-between p-4 border rounded-lg ${
                    tx.type === "income"
                      ? "border-green-200 bg-green-50 dark:bg-green-950"
                      : "border-red-200 bg-red-50 dark:bg-red-950"
                  }`}
                  data-testid={`transaction-actual-${tx.id}`}
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div
                      className={`p-2 rounded-full ${
                        tx.type === "income"
                          ? "bg-green-200 dark:bg-green-800"
                          : "bg-red-200 dark:bg-red-800"
                      }`}
                    >
                      {tx.type === "income" ? (
                        <TrendingUp className="w-4 h-4 text-green-700 dark:text-green-300" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-red-700 dark:text-red-300" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{tx.description}</p>
                      {tx.category && (
                        <Badge variant="outline" className="text-xs mt-1">
                          {tx.category}
                        </Badge>
                      )}
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-bold ${
                          tx.type === "income"
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"}${Number(tx.amount).toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-500">{tx.date}</p>
                    </div>
                  </div>
                  <div className="flex gap-1 ml-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        // TODO: Implement edit functionality
                        toast({
                          title: "В разработке",
                          description: "Редактирование скоро будет доступно",
                        });
                      }}
                      data-testid={`button-edit-${tx.id}`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteTransactionMutation.mutate(tx.id)}
                      disabled={deleteTransactionMutation.isPending}
                      data-testid={`button-delete-${tx.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              ))
            )}
            {actualTransactions.length > 10 && (
              <p className="text-center text-sm text-gray-500 mt-4">
                Показаны последние 10 транзакций
              </p>
            )}
          </TabsContent>

          <TabsContent value="planned" className="space-y-2">
            {loadingPlanned ? (
              <div className="text-center py-8 text-gray-500">Загрузка...</div>
            ) : dueRecurringTransactions.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Нет запланированных транзакций на сегодня
              </div>
            ) : (
              dueRecurringTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className={`flex items-center justify-between p-4 border-2 border-dashed rounded-lg ${
                    tx.category === "income"
                      ? "border-green-300 bg-green-50/50 dark:bg-green-950/50"
                      : "border-red-300 bg-red-50/50 dark:bg-red-950/50"
                  }`}
                  data-testid={`transaction-planned-${tx.id}`}
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div
                      className={`p-2 rounded-full ${
                        tx.category === "income"
                          ? "bg-green-200 dark:bg-green-800"
                          : "bg-red-200 dark:bg-red-800"
                      }`}
                    >
                      {tx.category === "income" ? (
                        <TrendingUp className="w-4 h-4 text-green-700 dark:text-green-300" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-red-700 dark:text-red-300" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{tx.title}</p>
                      <Badge variant="outline" className="text-xs mt-1">
                        {tx.category}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-bold ${
                          tx.category === "income"
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {tx.category === "income" ? "+" : "-"}${Number(tx.amount).toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-500">Ожидается: {tx.nextOccurrence}</p>
                    </div>
                  </div>
                  <div className="flex gap-1 ml-4">
                    <Button
                      variant="default"
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700"
                      onClick={() => confirmRecurringMutation.mutate(tx)}
                      disabled={confirmRecurringMutation.isPending}
                      data-testid={`button-confirm-${tx.id}`}
                    >
                      <Check className="w-4 h-4 mr-1" />
                      Подтвердить
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteRecurringMutation.mutate(tx.id)}
                      disabled={deleteRecurringMutation.isPending}
                      data-testid={`button-delete-recurring-${tx.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
