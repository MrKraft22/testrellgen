/**
 * Zod валидаторы для настроек пользователя
 */

import { z } from 'zod';

/**
 * Валидация обновления настроек пользователя
 */
export const updateUserSettingsSchema = z.object({
  tier: z.enum(["basic", "advanced"])
    .optional(),
  
  preferredCurrency: z.enum(["USD", "RUB", "IDR"])
    .optional(),
  
  language: z.enum(["en", "ru"])
    .optional()
    .default("en"),
  
  timezone: z.string()
    .optional(),
  
  emailNotifications: z.boolean()
    .optional(),
  
  telegramNotifications: z.boolean()
    .optional(),
  
  budgetAlerts: z.boolean()
    .optional(),
  
  weeklyReports: z.boolean()
    .optional(),
  
  monthlyReports: z.boolean()
    .optional(),
});

/**
 * Валидация обновления профиля пользователя
 */
export const updateUserProfileSchema = z.object({
  name: z.string()
    .min(2, "Имя должно содержать минимум 2 символа")
    .max(100, "Имя слишком длинное")
    .optional(),
  
  email: z.string()
    .email("Неверный формат email")
    .optional(),
  
  activeIncome: z.number()
    .min(0)
    .max(99999999.99)
    .optional(),
  
  passiveIncome: z.number()
    .min(0)
    .max(99999999.99)
    .optional(),
  
  investmentReturns: z.number()
    .min(0)
    .max(99999999.99)
    .optional(),
  
  basicExpenses: z.number()
    .min(0)
    .max(99999999.99)
    .optional(),
  
  personalExpenses: z.number()
    .min(0)
    .max(99999999.99)
    .optional(),
  
  investments: z.number()
    .min(0)
    .max(99999999.99)
    .optional(),
});

/**
 * Валидация добавления API ключа (BYOK)
 */
export const addApiKeySchema = z.object({
  service: z.enum(["anthropic", "openai", "gmail", "telegram"]),
  
  apiKey: z.string()
    .min(10, "API ключ слишком короткий")
    .max(500, "API ключ слишком длинный"),
  
  isActive: z.boolean()
    .optional()
    .default(true),
});

/**
 * Валидация обновления API ключа
 */
export const updateApiKeySchema = z.object({
  apiKey: z.string()
    .min(10)
    .max(500)
    .optional(),
  
  isActive: z.boolean()
    .optional(),
});

/**
 * Валидация изменения пароля
 */
export const changePasswordSchema = z.object({
  currentPassword: z.string()
    .min(8, "Текущий пароль должен содержать минимум 8 символов"),
  
  newPassword: z.string()
    .min(8, "Новый пароль должен содержать минимум 8 символов")
    .max(100, "Пароль слишком длинный")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Пароль должен содержать заглавные, строчные буквы и цифры"
    ),
  
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Пароли не совпадают",
  path: ["confirmPassword"],
});

/**
 * Валидация onboarding шагов
 */
export const updateOnboardingSchema = z.object({
  hasSeenWelcomeTour: z.boolean().optional(),
  hasSetupTelegram: z.boolean().optional(),
  hasCreatedFirstGoal: z.boolean().optional(),
  completedAt: z.string().datetime().optional(),
});

/**
 * Валидация настроек бюджетных лимитов
 */
export const budgetLimitSettingsSchema = z.object({
  categoryId: z.number().positive(),
  
  monthlyLimit: z.number()
    .positive()
    .max(99999999.99),
  
  period: z.enum(["monthly", "weekly", "daily"])
    .default("monthly"),
  
  warningThreshold: z.number()
    .min(1)
    .max(100)
    .default(80),
  
  alertThreshold: z.number()
    .min(1)
    .max(100)
    .default(100),
  
  enableTelegramNotifications: z.boolean()
    .default(true),
  
  enableEmailNotifications: z.boolean()
    .default(false),
});

// Типы для TypeScript
export type UpdateUserSettingsInput = z.infer<typeof updateUserSettingsSchema>;
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>;
export type AddApiKeyInput = z.infer<typeof addApiKeySchema>;
export type UpdateApiKeyInput = z.infer<typeof updateApiKeySchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateOnboardingInput = z.infer<typeof updateOnboardingSchema>;
export type BudgetLimitSettingsInput = z.infer<typeof budgetLimitSettingsSchema>;
