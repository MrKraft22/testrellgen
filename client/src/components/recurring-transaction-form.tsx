import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { CalendarIcon, DollarSign, Repeat, Clock } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import type { RecurringTransaction, InsertRecurringTransaction, Partner } from "@shared/schema";

const recurringTransactionSchema = z.object({
  title: z.string().min(1, "Название обязательно").max(100, "Название слишком длинное"),
  description: z.string().optional(),
  amount: z.number().positive("Сумма должна быть положительной"),
  category: z.enum(["income", "expense", "investment"], { message: "Выберите категорию" }),
  type: z.enum(["monthly", "weekly", "yearly", "custom"], { message: "Выберите тип повтора" }),
  frequency: z.number().min(1, "Частота должна быть больше 0").default(1),
  startDate: z.date({ message: "Дата начала обязательна" }),
  endDate: z.date().optional(),
});

type RecurringTransactionFormData = z.infer<typeof recurringTransactionSchema>;

interface RecurringTransactionFormProps {
  partner: Partner;
  transaction?: RecurringTransaction;
  onClose: () => void;
}

export function RecurringTransactionForm({ partner, transaction, onClose }: RecurringTransactionFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const form = useForm<RecurringTransactionFormData>({
    resolver: zodResolver(recurringTransactionSchema),
    defaultValues: transaction ? {
      title: transaction.title,
      description: transaction.description || "",
      amount: Number(transaction.amount),
      category: transaction.category as "income" | "expense" | "investment",
      type: transaction.type as "monthly" | "weekly" | "yearly" | "custom", 
      frequency: transaction.frequency || 1,
      startDate: transaction.startDate ? new Date(transaction.startDate) : new Date(),
      endDate: transaction.endDate ? new Date(transaction.endDate) : undefined,
    } : {
      title: "",
      description: "",
      amount: "" as any,
      category: "expense" as const,
      type: "monthly" as const,
      frequency: 1,
      startDate: new Date(),
    },
  });

  // Создание recurring transaction
  const createMutation = useMutation({
    mutationFn: async (data: RecurringTransactionFormData) => {
      const payload: Partial<InsertRecurringTransaction> = {
        partnerId: partner.id,
        title: data.title,
        description: data.description,
        amount: data.amount.toString(),
        category: data.category,
        type: data.type,
        frequency: data.frequency,
        startDate: format(data.startDate, 'yyyy-MM-dd'),
        endDate: data.endDate ? format(data.endDate, 'yyyy-MM-dd') : undefined,
        nextOccurrence: format(data.startDate, 'yyyy-MM-dd'),
        isActive: true,
      };
      
      return apiRequest("POST", "/api/planning/recurring-transactions", payload);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Повторяющаяся операция создана",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/recurring-transactions"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось создать операцию",
        variant: "destructive",
      });
    },
  });

  // Обновление recurring transaction
  const updateMutation = useMutation({
    mutationFn: async (data: RecurringTransactionFormData) => {
      if (!transaction?.id) throw new Error("ID транзакции не найден");
      
      const payload = {
        title: data.title,
        description: data.description,
        amount: data.amount.toString(),
        category: data.category,
        type: data.type,
        frequency: data.frequency,
        startDate: format(data.startDate, 'yyyy-MM-dd'),
        endDate: data.endDate ? format(data.endDate, 'yyyy-MM-dd') : undefined,
        nextOccurrence: format(data.startDate, 'yyyy-MM-dd'),
      };
      
      return apiRequest("PUT", `/api/planning/recurring-transactions/${transaction.id}`, payload);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Повторяющаяся операция обновлена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/recurring-transactions"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось обновить операцию",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: RecurringTransactionFormData) => {
    if (transaction) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;
  const categoryType = form.watch("category");
  const repeatType = form.watch("type");

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
          <Repeat className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">
            {transaction ? "Редактировать операцию" : "Новая повторяющаяся операция"}
          </h2>
          <p className="text-sm text-gray-600">
            Автоматически создавайте регулярные доходы и расходы
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Основная информация */}
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Название операции</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Например: Зарплата, Аренда, Коммунальные услуги"
                      data-testid="input-title"
                      {...field}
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
                  <FormLabel>Описание (опционально)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Дополнительная информация об операции"
                      data-testid="textarea-description"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Сумма ($)</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          className="pl-10"
                          placeholder="0.00"
                          data-testid="input-amount"
                          {...field}
                          value={field.value || ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            field.onChange(value === "" ? "" : Number(value));
                          }}
                        />
                      </div>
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
                    <FormLabel>Категория</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-category">
                          <SelectValue placeholder="Выберите категорию" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="income">
                          <div className="flex items-center space-x-2">
                            <div className="w-3 h-3 bg-green-500 rounded-full" />
                            <span>Доход</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="expense">
                          <div className="flex items-center space-x-2">
                            <div className="w-3 h-3 bg-red-500 rounded-full" />
                            <span>Расход</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="investment">
                          <div className="flex items-center space-x-2">
                            <div className="w-3 h-3 bg-blue-500 rounded-full" />
                            <span>Инвестиция</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Настройки повтора */}
          <div className="space-y-4 border-t pt-6">
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-gray-500" />
              <h3 className="text-lg font-medium">Настройки повтора</h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Тип повтора</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-type">
                          <SelectValue placeholder="Выберите тип" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="monthly">Ежемесячно</SelectItem>
                        <SelectItem value="weekly">Еженедельно</SelectItem>
                        <SelectItem value="yearly">Ежегодно</SelectItem>
                        <SelectItem value="custom">Произвольный</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Частота {repeatType === 'monthly' && '(каждые N месяцев)'}
                      {repeatType === 'weekly' && '(каждые N недель)'}
                      {repeatType === 'yearly' && '(каждые N лет)'}
                      {repeatType === 'custom' && '(каждые N периодов)'}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="52"
                        placeholder="1"
                        data-testid="input-frequency"
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Дата начала</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-start-date"
                          >
                            {field.value ? (
                              format(field.value, "PPP", { locale: ru })
                            ) : (
                              <span>Выберите дату</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date < new Date(new Date().setDate(new Date().getDate() - 1))
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Дата окончания (опционально)</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-end-date"
                          >
                            {field.value ? (
                              format(field.value, "PPP", { locale: ru })
                            ) : (
                              <span>Без ограничения</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date < form.getValues("startDate") ||
                            date < new Date(new Date().setDate(new Date().getDate() - 1))
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Preview */}
          {form.formState.isValid && (
            <div className="space-y-3 border-t pt-6">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">Предпросмотр:</h3>
              <div className="p-3 sm:p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      categoryType === 'income' ? 'bg-green-100 dark:bg-green-900' : 
                      categoryType === 'expense' ? 'bg-red-100 dark:bg-red-900' : 'bg-blue-100 dark:bg-blue-900'
                    }`}>
                      <DollarSign className={`w-4 h-4 ${
                        categoryType === 'income' ? 'text-green-600 dark:text-green-400' : 
                        categoryType === 'expense' ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'
                      }`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{form.getValues("title") || "Название операции"}</p>
                      <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs">
                          {categoryType === 'income' ? 'Доход' : 
                           categoryType === 'expense' ? 'Расход' : 'Инвестиция'}
                        </Badge>
                        <Badge variant="secondary" className="text-xs max-w-[120px] sm:max-w-none truncate">
                          {repeatType === 'monthly' ? `Каждые ${form.getValues("frequency")} мес.` :
                           repeatType === 'weekly' ? `Каждые ${form.getValues("frequency")} нед.` :
                           repeatType === 'yearly' ? `Каждые ${form.getValues("frequency")} г.` :
                           `Каждые ${form.getValues("frequency")} период.`}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="text-left sm:text-right flex-shrink-0">
                    <p className={`font-semibold ${
                      categoryType === 'income' ? 'text-green-600 dark:text-green-400' : 
                      categoryType === 'expense' ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'
                    }`}>
                      {categoryType === 'income' ? '+' : '-'}${form.getValues("amount")?.toLocaleString() || '0'}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Начало: {form.getValues("startDate") ? 
                        format(form.getValues("startDate"), "dd.MM.yyyy") : "Не выбрано"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Кнопки */}
          <div className="flex justify-end space-x-3 border-t pt-6">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              data-testid="button-cancel"
            >
              Отмена
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              data-testid="button-save"
            >
              {isLoading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />}
              {transaction ? "Обновить" : "Создать"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}