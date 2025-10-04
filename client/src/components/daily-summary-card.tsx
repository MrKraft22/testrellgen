import { Plus, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const transactionFormSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.string().min(1, "Сумма обязательна"),
  description: z.string().min(1, "Описание обязательно"),
  category: z.string().optional(),
  date: z.string().optional(),
});

type TransactionFormValues = z.infer<typeof transactionFormSchema>;

interface DailySummaryCardProps {
  income: number;
  expenses: number;
  period: string;
  partnerId: number;
  operationCount: number;
}

export function DailySummaryCard({ income, expenses, period, partnerId, operationCount }: DailySummaryCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [transactionType, setTransactionType] = useState<"income" | "expense">("income");
  const { toast } = useToast();

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      type: "income",
      amount: "",
      description: "",
      category: "",
      date: new Date().toISOString().split('T')[0],
    },
  });

  const createTransactionMutation = useMutation({
    mutationFn: async (data: TransactionFormValues) => {
      return await apiRequest("POST", `/api/partners/${partnerId}/transactions`, {
        ...data,
        amount: Number(data.amount),
        date: data.date || new Date().toISOString().split('T')[0],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partners", partnerId, "transactions"] });
      toast({
        title: transactionType === "income" ? "Доход добавлен" : "Расход добавлен",
        description: "Транзакция успешно создана",
      });
      setDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось создать транзакцию",
        variant: "destructive",
      });
    },
  });

  const handleAddTransaction = (type: "income" | "expense") => {
    setTransactionType(type);
    form.setValue("type", type);
    setDialogOpen(true);
  };

  const onSubmit = (data: TransactionFormValues) => {
    createTransactionMutation.mutate(data);
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-6">
        <Card className="border-green-200 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950 dark:to-green-900">
          <CardContent className="p-3 sm:p-4 lg:p-6">
            <div className="flex items-start justify-between mb-3 sm:mb-4">
              <div>
                <p className="text-xs sm:text-sm text-green-700 dark:text-green-300 font-medium mb-1">Доходы</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold text-green-600 dark:text-green-400">
                    +${income.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                  {operationCount} операций
                </p>
              </div>
              <div className="p-2 sm:p-3 bg-green-200 dark:bg-green-800 rounded-full">
                <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-green-700 dark:text-green-300" />
              </div>
            </div>
            <Button
              onClick={() => handleAddTransaction("income")}
              size="sm"
              className="w-full bg-green-600 hover:bg-green-700 text-white h-8 sm:h-9"
              data-testid="button-add-income"
            >
              <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
              Доход
            </Button>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950 dark:to-red-900">
          <CardContent className="p-3 sm:p-4 lg:p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-sm text-red-700 dark:text-red-300 font-medium mb-1">Расходы</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-red-600 dark:text-red-400">
                    -${expenses.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                  {operationCount} операций
                </p>
              </div>
              <div className="p-3 bg-red-200 dark:bg-red-800 rounded-full">
                <TrendingDown className="w-6 h-6 text-red-700 dark:text-red-300" />
              </div>
            </div>
            <Button
              onClick={() => handleAddTransaction("expense")}
              size="sm"
              className="w-full bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-add-expense"
            >
              <Plus className="w-4 h-4 mr-2" />
              Расход
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {transactionType === "income" ? "Добавить доход" : "Добавить расход"}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Сумма ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="100.00"
                        {...field}
                        data-testid="input-amount"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Описание</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Зарплата, покупка и т.д."
                        {...field}
                        data-testid="input-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Категория (опционально)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Еда, транспорт и т.д."
                        {...field}
                        data-testid="input-category"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Дата</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        data-testid="input-date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  className="flex-1"
                  data-testid="button-cancel"
                >
                  Отмена
                </Button>
                <Button
                  type="submit"
                  className={`flex-1 ${transactionType === "income" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
                  disabled={createTransactionMutation.isPending}
                  data-testid="button-submit-transaction"
                >
                  {createTransactionMutation.isPending ? "Добавление..." : "Добавить"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
