/**
 * Zod валидаторы для транзакций
 * Переиспользуемые схемы валидации для API эндпоинтов
 */

import { z } from 'zod';

/**
 * Валидация создания транзакции
 */
export const createTransactionSchema = z.object({
  amount: z.number()
    .positive("Сумма должна быть положительной")
    .max(99999999.99, "Максимальная сумма $99,999,999.99")
    .finite("Сумма должна быть конечным числом"),
  
  description: z.string()
    .min(1, "Описание обязательно")
    .max(500, "Описание слишком длинное"),
  
  category: z.string()
    .min(1, "Категория обязательна")
    .max(50, "Название категории слишком длинное"),
  
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD"),
  
  originalAmount: z.number()
    .positive()
    .max(99999999.99)
    .optional(),
  
  originalCurrency: z.string()
    .regex(/^[A-Z]{3}$/, "Код валюты должен содержать 3 заглавные буквы")
    .optional()
    .default("USD"),
  
  exchangeRate: z.number()
    .positive()
    .min(0.001)
    .max(10000)
    .optional(),
  
  walletId: z.number()
    .positive()
    .optional(),
  
  notes: z.string()
    .max(1000)
    .optional(),
  
  tags: z.array(z.string())
    .optional(),
});

/**
 * Валидация обновления транзакции
 */
export const updateTransactionSchema = createTransactionSchema.partial();

/**
 * Валидация фильтров для получения транзакций
 */
export const getTransactionsFiltersSchema = z.object({
  startDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  
  endDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  
  category: z.string()
    .optional(),
  
  minAmount: z.number()
    .positive()
    .optional(),
  
  maxAmount: z.number()
    .positive()
    .optional(),
  
  walletId: z.number()
    .positive()
    .optional(),
  
  limit: z.number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .default(100),
  
  offset: z.number()
    .int()
    .min(0)
    .optional()
    .default(0),
  
  sortBy: z.enum(['date', 'amount', 'category'])
    .optional()
    .default('date'),
  
  sortOrder: z.enum(['asc', 'desc'])
    .optional()
    .default('desc'),
});

/**
 * Валидация bulk создания транзакций
 */
export const bulkCreateTransactionsSchema = z.object({
  transactions: z.array(createTransactionSchema)
    .min(1, "Минимум одна транзакция")
    .max(100, "Максимум 100 транзакций за раз"),
});

/**
 * Валидация bulk удаления транзакций
 */
export const bulkDeleteTransactionsSchema = z.object({
  transactionIds: z.array(z.number().positive())
    .min(1, "Минимум один ID")
    .max(100, "Максимум 100 ID за раз"),
});

/**
 * Валидация рекуррентных транзакций
 */
export const createRecurringTransactionSchema = z.object({
  title: z.string()
    .min(1, "Название обязательно")
    .max(100, "Название слишком длинное"),
  
  amount: z.number()
    .positive("Сумма должна быть положительной")
    .max(99999999.99),
  
  category: z.enum(["income", "expense", "investment"]),
  
  type: z.enum(["monthly", "weekly", "yearly", "custom"]),
  
  frequency: z.number()
    .int()
    .min(1)
    .max(365),
  
  startDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
  
  endDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  
  originalCurrency: z.string()
    .regex(/^[A-Z]{3}$/)
    .optional()
    .default("USD"),
  
  requiresConfirmation: z.boolean()
    .optional()
    .default(false),
  
  dayOfMonth: z.number()
    .int()
    .min(1)
    .max(31)
    .optional(),
  
  notes: z.string()
    .max(1000)
    .optional(),
});

export const updateRecurringTransactionSchema = createRecurringTransactionSchema.partial();

// Типы для TypeScript
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type GetTransactionsFilters = z.infer<typeof getTransactionsFiltersSchema>;
export type BulkCreateTransactionsInput = z.infer<typeof bulkCreateTransactionsSchema>;
export type BulkDeleteTransactionsInput = z.infer<typeof bulkDeleteTransactionsSchema>;
export type CreateRecurringTransactionInput = z.infer<typeof createRecurringTransactionSchema>;
export type UpdateRecurringTransactionInput = z.infer<typeof updateRecurringTransactionSchema>;
