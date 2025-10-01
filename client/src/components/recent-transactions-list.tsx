import { Check, Edit2, Trash2, TrendingUp, TrendingDown, Eye } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  const [showAllDialog, setShowAllDialog] = useState(false);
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

  // Separate actual transactions by type
  const actualIncome = actualTransactions.filter(tx => tx.type === 'income');
  const actualExpenses = actualTransactions.filter(tx => tx.type === 'expense');

  // Separate planned transactions by type
  const plannedIncome = dueRecurringTransactions.filter(tx => tx.category === 'income');
  const plannedExpenses = dueRecurringTransactions.filter(tx => tx.category === 'expense');

  // Confirm recurring transaction mutation
  const confirmRecurringMutation = useMutation({
    mutationFn: async (recurringTx: RecurringTransaction) => {
      await apiRequest("POST", `/api/partners/${partnerId}/transactions`, {
        type: recurringTx.category,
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
      await apiRequest("DELETE", `/api/transactions/${id}`);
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
      await apiRequest("DELETE", `/api/planning/recurring-transactions/${id}`);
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

  // Transaction item component for actual transactions
  const ActualTransactionItem = ({ tx }: { tx: DailyTransaction }) => (
    <div
      className={`flex items-center justify-between p-3 border rounded-lg ${
        tx.type === "income"
          ? "border-green-200 bg-green-50 dark:bg-green-950"
          : "border-red-200 bg-red-50 dark:bg-red-950"
      }`}
      data-testid={`transaction-actual-${tx.id}`}
    >
      <div className="flex items-center gap-2 flex-1">
        <div
          className={`p-1.5 rounded-full ${
            tx.type === "income"
              ? "bg-green-200 dark:bg-green-800"
              : "bg-red-200 dark:bg-red-800"
          }`}
        >
          {tx.type === "income" ? (
            <TrendingUp className="w-3 h-3 text-green-700 dark:text-green-300" />
          ) : (
            <TrendingDown className="w-3 h-3 text-red-700 dark:text-red-300" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{tx.description}</p>
          {tx.category && (
            <Badge variant="outline" className="text-xs mt-0.5">
              {tx.category}
            </Badge>
          )}
        </div>
        <div className="text-right">
          <p
            className={`font-bold text-sm ${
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
      <div className="flex gap-1 ml-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            toast({
              title: "В разработке",
              description: "Редактирование скоро будет доступно",
            });
          }}
          data-testid={`button-edit-${tx.id}`}
        >
          <Edit2 className="w-3 h-3" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => deleteTransactionMutation.mutate(tx.id)}
          disabled={deleteTransactionMutation.isPending}
          data-testid={`button-delete-${tx.id}`}
        >
          <Trash2 className="w-3 h-3 text-red-600" />
        </Button>
      </div>
    </div>
  );

  // Transaction item component for planned transactions
  const PlannedTransactionItem = ({ tx }: { tx: RecurringTransaction }) => (
    <div
      className={`flex items-center justify-between p-3 border-2 border-dashed rounded-lg ${
        tx.category === "income"
          ? "border-green-300 bg-green-50/50 dark:bg-green-950/50"
          : "border-red-300 bg-red-50/50 dark:bg-red-950/50"
      }`}
      data-testid={`transaction-planned-${tx.id}`}
    >
      <div className="flex items-center gap-2 flex-1">
        <div
          className={`p-1.5 rounded-full ${
            tx.category === "income"
              ? "bg-green-200 dark:bg-green-800"
              : "bg-red-200 dark:bg-red-800"
          }`}
        >
          {tx.category === "income" ? (
            <TrendingUp className="w-3 h-3 text-green-700 dark:text-green-300" />
          ) : (
            <TrendingDown className="w-3 h-3 text-red-700 dark:text-red-300" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{tx.title}</p>
          <Badge variant="outline" className="text-xs mt-0.5">
            {tx.category}
          </Badge>
        </div>
        <div className="text-right">
          <p
            className={`font-bold text-sm ${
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
      <div className="flex gap-1 ml-2">
        <Button
          variant="default"
          size="sm"
          className="bg-blue-600 hover:bg-blue-700"
          onClick={() => confirmRecurringMutation.mutate(tx)}
          disabled={confirmRecurringMutation.isPending}
          data-testid={`button-confirm-${tx.id}`}
        >
          <Check className="w-3 h-3 mr-1" />
          Подтвердить
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => deleteRecurringMutation.mutate(tx.id)}
          disabled={deleteRecurringMutation.isPending}
          data-testid={`button-delete-recurring-${tx.id}`}
        >
          <Trash2 className="w-3 h-3 text-red-600" />
        </Button>
      </div>
    </div>
  );

  return (
    <>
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

            <TabsContent value="actual">
              {loadingActual ? (
                <div className="text-center py-8 text-gray-500">Загрузка...</div>
              ) : actualTransactions.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Нет фактических транзакций за выбранный период
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Доходы */}
                    <div>
                      <h3 className="font-semibold text-sm text-green-700 dark:text-green-400 mb-2">
                        Доходы
                      </h3>
                      {actualIncome.length === 0 ? (
                        <p className="text-sm text-gray-500 italic">Нет доходов</p>
                      ) : (
                        <div className="space-y-2">
                          {actualIncome.slice(0, 5).map((tx) => (
                            <ActualTransactionItem key={tx.id} tx={tx} />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Расходы */}
                    <div>
                      <h3 className="font-semibold text-sm text-red-700 dark:text-red-400 mb-2">
                        Расходы
                      </h3>
                      {actualExpenses.length === 0 ? (
                        <p className="text-sm text-gray-500 italic">Нет расходов</p>
                      ) : (
                        <div className="space-y-2">
                          {actualExpenses.slice(0, 5).map((tx) => (
                            <ActualTransactionItem key={tx.id} tx={tx} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {actualTransactions.length > 5 && (
                    <div className="text-center mt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAllDialog(true)}
                        data-testid="button-show-all-actual"
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Показать все ({actualTransactions.length})
                      </Button>
                    </div>
                  )}
                </>
              )}
            </TabsContent>

            <TabsContent value="planned">
              {loadingPlanned ? (
                <div className="text-center py-8 text-gray-500">Загрузка...</div>
              ) : dueRecurringTransactions.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Нет запланированных транзакций на сегодня
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Доходы */}
                    <div>
                      <h3 className="font-semibold text-sm text-green-700 dark:text-green-400 mb-2">
                        Доходы
                      </h3>
                      {plannedIncome.length === 0 ? (
                        <p className="text-sm text-gray-500 italic">Нет запланированных доходов</p>
                      ) : (
                        <div className="space-y-2">
                          {plannedIncome.slice(0, 5).map((tx) => (
                            <PlannedTransactionItem key={tx.id} tx={tx} />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Расходы */}
                    <div>
                      <h3 className="font-semibold text-sm text-red-700 dark:text-red-400 mb-2">
                        Расходы
                      </h3>
                      {plannedExpenses.length === 0 ? (
                        <p className="text-sm text-gray-500 italic">Нет запланированных расходов</p>
                      ) : (
                        <div className="space-y-2">
                          {plannedExpenses.slice(0, 5).map((tx) => (
                            <PlannedTransactionItem key={tx.id} tx={tx} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {dueRecurringTransactions.length > 5 && (
                    <div className="text-center mt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAllDialog(true)}
                        data-testid="button-show-all-planned"
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Показать все ({dueRecurringTransactions.length})
                      </Button>
                    </div>
                  )}
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Show All Dialog */}
      <Dialog open={showAllDialog} onOpenChange={setShowAllDialog}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {activeTab === "actual" ? "Все фактические транзакции" : "Все запланированные транзакции"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Доходы */}
            <div>
              <h3 className="font-semibold text-lg text-green-700 dark:text-green-400 mb-3">
                Доходы
              </h3>
              <div className="space-y-2">
                {activeTab === "actual" ? (
                  actualIncome.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">Нет доходов</p>
                  ) : (
                    actualIncome.map((tx) => <ActualTransactionItem key={tx.id} tx={tx} />)
                  )
                ) : (
                  plannedIncome.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">Нет запланированных доходов</p>
                  ) : (
                    plannedIncome.map((tx) => <PlannedTransactionItem key={tx.id} tx={tx} />)
                  )
                )}
              </div>
            </div>

            {/* Расходы */}
            <div>
              <h3 className="font-semibold text-lg text-red-700 dark:text-red-400 mb-3">
                Расходы
              </h3>
              <div className="space-y-2">
                {activeTab === "actual" ? (
                  actualExpenses.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">Нет расходов</p>
                  ) : (
                    actualExpenses.map((tx) => <ActualTransactionItem key={tx.id} tx={tx} />)
                  )
                ) : (
                  plannedExpenses.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">Нет запланированных расходов</p>
                  ) : (
                    plannedExpenses.map((tx) => <PlannedTransactionItem key={tx.id} tx={tx} />)
                  )
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
