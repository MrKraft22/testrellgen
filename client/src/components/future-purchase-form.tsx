import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { CalendarIcon, DollarSign, ShoppingBag } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { insertFuturePurchaseSchema, type FuturePurchase, type Partner } from "@shared/schema";

// Extend shared schema for UI with date conversion
const futurePurchaseFormSchema = insertFuturePurchaseSchema
  .omit({ partnerId: true, coupleId: true, isActive: true, targetDate: true })
  .extend({
    amount: z.number().positive("Сумма должна быть положительной"),
    targetDate: z.date().optional(),
  });

type FuturePurchaseFormData = z.infer<typeof futurePurchaseFormSchema>;

interface FuturePurchaseFormProps {
  partner: Partner;
  purchase?: FuturePurchase;
  onClose: () => void;
}

export function FuturePurchaseForm({ partner, purchase, onClose }: FuturePurchaseFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const form = useForm<FuturePurchaseFormData>({
    resolver: zodResolver(futurePurchaseFormSchema),
    defaultValues: purchase ? {
      title: purchase.title,
      description: purchase.description || "",
      amount: Number(purchase.amount),
      targetDate: purchase.targetDate ? new Date(purchase.targetDate) : undefined,
    } : {
      title: "",
      description: "",
      amount: "" as any,
      targetDate: undefined,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: FuturePurchaseFormData) => {
      const payload = {
        partnerId: partner.id,
        title: data.title,
        description: data.description,
        amount: data.amount.toString(),
        targetDate: data.targetDate ? format(data.targetDate, 'yyyy-MM-dd') : null,
        isActive: true,
      };
      
      return apiRequest("POST", "/api/planning/future-purchases", payload);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Покупка добавлена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/future-purchases"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось создать покупку",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FuturePurchaseFormData) => {
      if (!purchase?.id) throw new Error("ID покупки не найден");
      
      const payload = {
        title: data.title,
        description: data.description,
        amount: data.amount.toString(),
        targetDate: data.targetDate ? format(data.targetDate, 'yyyy-MM-dd') : null,
      };
      
      return apiRequest("PUT", `/api/planning/future-purchases/${purchase.id}`, payload);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Покупка обновлена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/future-purchases"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось обновить покупку",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FuturePurchaseFormData) => {
    if (purchase) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">
          {purchase ? "Редактировать покупку" : "Новая покупка"}
        </h2>
        <p className="text-sm text-gray-600 mt-1">
          {!purchase && "Добавьте желаемую покупку. Если укажете дату, она попадёт в запланированные расходы"}
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Название покупки *</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Например: iPhone 16 Pro"
                    {...field}
                    data-testid="input-purchase-title"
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
                    placeholder="Дополнительная информация о покупке..."
                    className="resize-none"
                    {...field}
                    data-testid="input-purchase-description"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Стоимость (USD) *</FormLabel>
                <FormControl>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="1200.00"
                      className="pl-9"
                      {...field}
                      onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : "")}
                      data-testid="input-purchase-amount"
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="targetDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Целевая дата (опционально)</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                        data-testid="button-purchase-date"
                      >
                        {field.value ? (
                          format(field.value, "d MMMM yyyy", { locale: ru })
                        ) : (
                          <span>Без даты (список желаний)</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      locale={ru}
                      initialFocus
                    />
                    {field.value && (
                      <div className="p-3 border-t">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="w-full"
                          onClick={() => field.onChange(undefined)}
                        >
                          Убрать дату
                        </Button>
                      </div>
                    )}
                  </PopoverContent>
                </Popover>
                <p className="text-xs text-gray-500">
                  Если дата не указана, покупка попадёт в список желаний
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-end space-x-3 pt-4">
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
              className="bg-green-500 hover:bg-green-600"
              data-testid="button-submit"
            >
              {isLoading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />}
              {purchase ? "Обновить" : "Создать"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
