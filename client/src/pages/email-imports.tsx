import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { Mail, RefreshCw, CheckCircle, AlertCircle, Edit, Calendar } from "lucide-react";
import type { DailyTransaction, GmailImportLog } from "@shared/schema";

export default function EmailImports() {
  const { toast } = useToast();
  const [filter, setFilter] = useState<"all" | "needsReview" | "reviewed">("all");

  const { data: transactions, isLoading: loadingTransactions } = useQuery<DailyTransaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: importLogs, isLoading: loadingLogs } = useQuery<GmailImportLog[]>({
    queryKey: ["/api/gmail/import/status"],
  });

  const importMutation = useMutation({
    mutationFn: () => apiRequest("/api/gmail/import", "POST"),
    onSuccess: (data: any) => {
      toast({
        title: "Импорт завершён",
        description: `Обработано: ${data.processed}, создано транзакций: ${data.transactions.length}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/import/status"] });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка импорта",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, category }: { id: number; category: string }) =>
      apiRequest(`/api/transactions/${id}/assign-category`, "POST", { category }),
    onSuccess: (data: any) => {
      toast({
        title: "Категория обновлена",
        description: data.similarCount > 0 
          ? `Также обновлено ${data.similarCount} похожих транзакций`
          : "Категория успешно изменена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const gmailTransactions = transactions?.filter(t => t.source === "gmail") || [];
  
  const filteredTransactions = gmailTransactions.filter(t => {
    if (filter === "needsReview") return t.needsReview;
    if (filter === "reviewed") return !t.needsReview;
    return true;
  });

  const stats = {
    total: gmailTransactions.length,
    needsReview: gmailTransactions.filter(t => t.needsReview).length,
    reviewed: gmailTransactions.filter(t => !t.needsReview).length,
  };

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
          <Mail className="w-8 h-8" />
          Импорт из почты
        </h1>
        <p className="text-muted-foreground">
          Автоматический импорт транзакций Maybank из Gmail
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Всего транзакций</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Требуют проверки</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {stats.needsReview}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Проверено</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {stats.reviewed}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="transactions" data-testid="tab-transactions">
            Транзакции
          </TabsTrigger>
          <TabsTrigger value="history" data-testid="tab-history">
            История импорта
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Транзакции из Gmail</CardTitle>
                  <CardDescription>
                    {filteredTransactions.length} транзакций
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
                    <SelectTrigger className="w-[180px]" data-testid="select-filter">
                      <SelectValue placeholder="Фильтр" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Все</SelectItem>
                      <SelectItem value="needsReview">Требуют проверки</SelectItem>
                      <SelectItem value="reviewed">Проверено</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => importMutation.mutate()}
                    disabled={importMutation.isPending}
                    data-testid="button-manual-import"
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${importMutation.isPending ? 'animate-spin' : ''}`} />
                    Импортировать сейчас
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loadingTransactions ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : filteredTransactions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Mail className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Нет транзакций для отображения</p>
                  <p className="text-sm">Импорт происходит автоматически каждые 15 минут</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTransactions.map((transaction) => (
                    <TransactionCard
                      key={transaction.id}
                      transaction={transaction}
                      onUpdateCategory={(category) =>
                        updateCategoryMutation.mutate({
                          id: transaction.id,
                          category,
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>История импорта</CardTitle>
              <CardDescription>
                Логи автоматического импорта из Gmail
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingLogs ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : !importLogs || importLogs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>История импорта пуста</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {importLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                      data-testid={`import-log-${log.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-sm">
                          <div className="font-medium">
                            {format(new Date(log.createdAt!), "dd.MM.yyyy HH:mm")}
                          </div>
                          <div className="text-muted-foreground">
                            Email ID: {log.emailId.substring(0, 20)}...
                          </div>
                        </div>
                      </div>
                      <Badge variant={log.status === "success" ? "default" : "destructive"}>
                        {log.status === "success" ? (
                          <>
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Успешно
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3 mr-1" />
                            Ошибка
                          </>
                        )}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TransactionCard({
  transaction,
  onUpdateCategory,
}: {
  transaction: DailyTransaction;
  onUpdateCategory: (category: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [newCategory, setNewCategory] = useState(transaction.category || "");

  const handleSave = () => {
    if (newCategory && newCategory !== transaction.category) {
      onUpdateCategory(newCategory);
    }
    setIsEditing(false);
  };

  return (
    <div
      className={`p-4 border rounded-lg ${
        transaction.needsReview
          ? "border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950"
          : "bg-background"
      }`}
      data-testid={`transaction-${transaction.id}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium">{transaction.merchantName || transaction.description}</span>
            {transaction.needsReview && (
              <Badge variant="outline" className="text-orange-600 dark:text-orange-400">
                Требует проверки
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground space-y-1">
            <div>Дата: {format(new Date(transaction.date), "dd.MM.yyyy HH:mm")}</div>
            <div className="flex items-center gap-2">
              {isEditing ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="px-2 py-1 border rounded text-sm"
                    placeholder="Категория"
                    data-testid={`input-category-${transaction.id}`}
                  />
                  <Button size="sm" onClick={handleSave} data-testid={`button-save-${transaction.id}`}>
                    Сохранить
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setIsEditing(false);
                      setNewCategory(transaction.category || "");
                    }}
                  >
                    Отмена
                  </Button>
                </div>
              ) : (
                <>
                  <span>Категория: {transaction.category || "Не указана"}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2"
                    onClick={() => setIsEditing(true)}
                    data-testid={`button-edit-category-${transaction.id}`}
                  >
                    <Edit className="w-3 h-3" />
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
        <div className={`text-lg font-bold ${transaction.type === "income" ? "text-green-600" : "text-red-600"}`}>
          {transaction.type === "income" ? "+" : "-"}${Math.abs(Number(transaction.amount)).toFixed(2)}
        </div>
      </div>
    </div>
  );
}
