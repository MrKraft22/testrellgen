import { pgTable, text, serial, integer, boolean, timestamp, decimal, uuid, varchar, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations, sql } from "drizzle-orm";

// Users table for authentication and profiles
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  telegramId: text("telegram_id").unique(), // Telegram ID для привязки
  authToken: text("auth_token").unique(), // Уникальный токен для авторизации в Telegram
  isEmailVerified: boolean("is_email_verified").default(false),
  // Onboarding tracking fields
  hasSeenWelcomeTour: boolean("has_seen_welcome_tour").default(false),
  hasCreatedFirstPartner: boolean("has_created_first_partner").default(false),
  hasSetupTelegram: boolean("has_setup_telegram").default(false),
  hasCreatedFirstGoal: boolean("has_created_first_goal").default(false),
  onboardingCompletedAt: timestamp("onboarding_completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const partners = pgTable("partners", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  color: text("color").notNull(), // 'blue' or 'pink'
  activeIncome: decimal("active_income", { precision: 10, scale: 2 }).default("0"),
  passiveIncome: decimal("passive_income", { precision: 10, scale: 2 }).default("0"),
  investmentReturns: decimal("investment_returns", { precision: 10, scale: 2 }).default("0"),
  basicExpenses: decimal("basic_expenses", { precision: 10, scale: 2 }).default("0"),
  personalExpenses: decimal("personal_expenses", { precision: 10, scale: 2 }).default("0"),
  investments: decimal("investments", { precision: 10, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  targetDate: text("target_date").notNull(),
  totalBudget: decimal("total_budget", { precision: 10, scale: 2 }).notNull(),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const goalItems = pgTable("goal_items", {
  id: serial("id").primaryKey(),
  goalId: integer("goal_id").references(() => goals.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  cost: decimal("cost", { precision: 10, scale: 2 }).notNull(),
  partnerAContribution: decimal("partner_a_contribution", { precision: 10, scale: 2 }).default("0"),
  partnerBContribution: decimal("partner_b_contribution", { precision: 10, scale: 2 }).default("0"),
  icon: text("icon").default("Package"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const dailyTransactions = pgTable("daily_transactions", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }).notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  type: text("type").notNull(), // 'income' or 'expense'
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // Всегда в USD
  description: text("description").notNull(),
  category: text("category"), // optional category
  status: text("status").notNull().default("pending"), // 'pending', 'confirmed', 'rejected'
  originalCurrency: text("original_currency").default("USD"), // USD или RUB
  originalAmount: decimal("original_amount", { precision: 10, scale: 2 }), // Исходная сумма до конвертации
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 4 }), // Курс конвертации на момент записи
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const partnerInvites = pgTable("partner_invites", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(), // Уникальный токен для ссылки
  inviterPartnerId: integer("inviter_partner_id").references(() => partners.id, { onDelete: "cascade" }).notNull(),
  inviterName: text("inviter_name").notNull(), // Имя приглашающего
  inviteeEmail: text("invitee_email"), // Опциональный email приглашаемого
  inviteeName: text("invitee_name"), // Опциональное имя приглашаемого  
  status: text("status").notNull().default("pending"), // 'pending', 'accepted', 'expired'
  expiresAt: timestamp("expires_at").notNull(), // Время истечения приглашения
  acceptedAt: timestamp("accepted_at"), // Время принятия приглашения
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Couples table to link partners together
export const couples = pgTable("couples", {
  id: serial("id").primaryKey(),
  partnerAId: integer("partner_a_id").references(() => partners.id, { onDelete: "cascade" }).notNull(),
  partnerBId: integer("partner_b_id").references(() => partners.id, { onDelete: "cascade" }).notNull(),
  status: text("status").notNull().default("active"), // 'active', 'inactive', 'pending'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User settings for privacy controls and preferences
export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }).notNull().unique(),
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }),
  // Privacy controls
  hideIncomeFromPartner: boolean("hide_income_from_partner").default(false),
  showOnlyExpensesToPartner: boolean("show_only_expenses_to_partner").default(false),
  // Notification preferences
  enableTelegramNotifications: boolean("enable_telegram_notifications").default(true),
  enableEmailNotifications: boolean("enable_email_notifications").default(true),
  // Audit fields
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ one }) => ({
  partner: one(partners),
}));

export const partnersRelations = relations(partners, ({ many, one }) => ({
  user: one(users, {
    fields: [partners.userId],
    references: [users.id],
  }),
  dailyTransactions: many(dailyTransactions),
  sentInvites: many(partnerInvites, { relationName: "inviter" }),
  settings: one(userSettings),
}));

export const couplesRelations = relations(couples, ({ one }) => ({
  partnerA: one(partners, {
    fields: [couples.partnerAId],
    references: [partners.id],
    relationName: "partnerA",
  }),
  partnerB: one(partners, {
    fields: [couples.partnerBId],
    references: [partners.id],
    relationName: "partnerB",
  }),
}));

export const goalsRelations = relations(goals, ({ many }) => ({
  items: many(goalItems),
}));

export const goalItemsRelations = relations(goalItems, ({ one }) => ({
  goal: one(goals, {
    fields: [goalItems.goalId],
    references: [goals.id],
  }),
}));

export const dailyTransactionsRelations = relations(dailyTransactions, ({ one }) => ({
  partner: one(partners, {
    fields: [dailyTransactions.partnerId],
    references: [partners.id],
  }),
}));

export const partnerInvitesRelations = relations(partnerInvites, ({ one }) => ({
  inviter: one(partners, {
    fields: [partnerInvites.inviterPartnerId],
    references: [partners.id],
  }),
}));

export const userSettingsRelations = relations(userSettings, ({ one }) => ({
  partner: one(partners, {
    fields: [userSettings.partnerId],
    references: [partners.id],
  }),
  couple: one(couples, {
    fields: [userSettings.coupleId],
    references: [couples.id],
  }),
}));

// ====================== PLANNING SECTION ======================
// Secure planning tables with enterprise-grade dual ownership verification

export const recurringTransactions = pgTable("recurring_transactions", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
  
  // Security: Enterprise-grade dual ownership verification
  partnerId: integer("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  
  // Transaction details
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // USD amount
  category: varchar("category", { length: 50 }).notNull(), // income, expense, investment
  type: varchar("type", { length: 20 }).notNull(), // monthly, weekly, yearly, custom
  
  // Recurrence settings
  frequency: integer("frequency").notNull().default(1), // Every N periods
  startDate: date("start_date").notNull(),
  endDate: date("end_date"), // Nullable for indefinite
  nextOccurrence: date("next_occurrence").notNull(),
  
  // Planning metadata
  isActive: boolean("is_active").default(true),
  tags: text("tags").array().default(sql`ARRAY[]::text[]`), // Searchable tags
  
  // Original currency metadata for audit trail
  originalCurrency: varchar("original_currency", { length: 3 }).default("USD"),
  originalAmount: decimal("original_amount", { precision: 10, scale: 2 }),
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 6 }).default("1.0"),
});

export const budgetForecasts = pgTable("budget_forecasts", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
  
  // Security: Enterprise-grade dual ownership verification
  partnerId: integer("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  
  // Forecast parameters
  title: varchar("title", { length: 100 }).notNull(),
  forecastType: varchar("forecast_type", { length: 20 }).notNull(), // personal, couple, goal-based
  timeHorizon: integer("time_horizon").notNull(), // months (12, 24, 36, 48, 60)
  
  // Financial projections (all in USD)
  projectedIncome: decimal("projected_income", { precision: 12, scale: 2 }).notNull(),
  projectedExpenses: decimal("projected_expenses", { precision: 12, scale: 2 }).notNull(),
  projectedSavings: decimal("projected_savings", { precision: 12, scale: 2 }).notNull(),
  projectedInvestments: decimal("projected_investments", { precision: 12, scale: 2 }).notNull(),
  
  // Risk assessment
  confidenceLevel: integer("confidence_level").default(75), // 1-100%
  riskFactors: text("risk_factors").array().default(sql`ARRAY[]::text[]`),
  
  // Scenario analysis
  optimisticProjection: decimal("optimistic_projection", { precision: 12, scale: 2 }),
  pessimisticProjection: decimal("pessimistic_projection", { precision: 12, scale: 2 }),
  
  // Metadata
  isActive: boolean("is_active").default(true),
  notes: text("notes"),
});

export const savingsPlans = pgTable("savings_plans", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
  
  // Security: Enterprise-grade dual ownership verification
  partnerId: integer("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  
  // Plan details
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  targetAmount: decimal("target_amount", { precision: 12, scale: 2 }).notNull(), // USD
  currentAmount: decimal("current_amount", { precision: 12, scale: 2 }).default("0.00"),
  
  // Timeline
  targetDate: date("target_date").notNull(),
  monthlyContribution: decimal("monthly_contribution", { precision: 10, scale: 2 }),
  
  // Plan type and priority
  planType: varchar("plan_type", { length: 30 }).notNull(), // emergency, goal, investment, retirement
  priority: varchar("priority", { length: 10 }).default("medium"), // low, medium, high, critical
  
  // Progress tracking
  progressPercentage: decimal("progress_percentage", { precision: 5, scale: 2 }).default("0.00"),
  isCompleted: boolean("is_completed").default(false),
  completedAt: timestamp("completed_at"),
  
  // Linked entities
  linkedGoalId: integer("linked_goal_id").references(() => goals.id, { onDelete: "set null" }), // Optional goal link
  
  // Metadata
  isActive: boolean("is_active").default(true),
  tags: text("tags").array().default(sql`ARRAY[]::text[]`),
  notes: text("notes"),
});

// Planning Relations
export const recurringTransactionsRelations = relations(recurringTransactions, ({ one }) => ({
  partner: one(partners, {
    fields: [recurringTransactions.partnerId],
    references: [partners.id],
  }),
  couple: one(couples, {
    fields: [recurringTransactions.coupleId],
    references: [couples.id],
  }),
}));

export const budgetForecastsRelations = relations(budgetForecasts, ({ one }) => ({
  partner: one(partners, {
    fields: [budgetForecasts.partnerId],
    references: [partners.id],
  }),
  couple: one(couples, {
    fields: [budgetForecasts.coupleId],
    references: [couples.id],
  }),
}));

export const savingsPlansRelations = relations(savingsPlans, ({ one }) => ({
  partner: one(partners, {
    fields: [savingsPlans.partnerId],
    references: [partners.id],
  }),
  couple: one(couples, {
    fields: [savingsPlans.coupleId],
    references: [couples.id],
  }),
  linkedGoal: one(goals, {
    fields: [savingsPlans.linkedGoalId],
    references: [goals.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  email: z.string().email("Неверный формат email"),
  passwordHash: z.string().min(8, "Пароль должен содержать минимум 8 символов"),
});

export const insertPartnerSchema = createInsertSchema(partners).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCoupleSchema = createInsertSchema(couples).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGoalSchema = createInsertSchema(goals).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGoalItemSchema = createInsertSchema(goalItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDailyTransactionSchema = createInsertSchema(dailyTransactions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  amount: z.number().positive("Сумма должна быть положительной"),
  // Исправляем типы для валютных полей - принимаем числа и конвертируем в строки
  originalAmount: z.number().optional().transform(val => val?.toString()),
  exchangeRate: z.number().positive().optional().transform(val => val?.toString()),
});

export const insertPartnerInviteSchema = createInsertSchema(partnerInvites).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  token: z.string().min(1, "Токен обязателен"),
  inviterName: z.string().min(1, "Имя приглашающего обязательно"),
  status: z.enum(["pending", "accepted", "expired"]).default("pending"),
});

export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Planning insert schemas - SECURE validation
export const insertRecurringTransactionSchema = createInsertSchema(recurringTransactions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  title: z.string().min(1, "Название обязательно").max(100, "Название слишком длинное"),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы"),
  category: z.enum(["income", "expense", "investment"], { message: "Выберите категорию" }),
  type: z.enum(["monthly", "weekly", "yearly", "custom"], { message: "Выберите тип повтора" }),
  frequency: z.number().min(1, "Частота должна быть больше 0"),
  startDate: z.string().min(1, "Дата начала обязательна"),
  nextOccurrence: z.string().min(1, "Дата следующего повтора обязательна"),
});

export const insertBudgetForecastSchema = createInsertSchema(budgetForecasts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  title: z.string().min(1, "Название прогноза обязательно").max(100, "Название слишком длинное"),
  forecastType: z.enum(["personal", "couple", "goal-based"], { message: "Выберите тип прогноза" }),
  timeHorizon: z.number().min(12, "Минимум 12 месяцев").max(60, "Максимум 60 месяцев"),
  projectedIncome: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат дохода"),
  projectedExpenses: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат расходов"),
  projectedSavings: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат накоплений"),
  projectedInvestments: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат инвестиций"),
  confidenceLevel: z.number().min(1, "Минимум 1%").max(100, "Максимум 100%").optional(),
});

export const insertSavingsPlanSchema = createInsertSchema(savingsPlans).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
}).extend({
  title: z.string().min(1, "Название плана обязательно").max(100, "Название слишком длинное"),
  targetAmount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат целевой суммы"),
  currentAmount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат текущей суммы").optional(),
  targetDate: z.string().min(1, "Целевая дата обязательна"),
  planType: z.enum(["emergency", "goal", "investment", "retirement"], { message: "Выберите тип плана" }),
  priority: z.enum(["low", "medium", "high", "critical"], { message: "Выберите приоритет" }).optional(),
  monthlyContribution: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат месячного взноса").optional(),
});

// Update schemas
export const updateUserSchema = insertUserSchema.partial();
export const updatePartnerSchema = insertPartnerSchema.partial();
export const updateCoupleSchema = insertCoupleSchema.partial();
export const updateGoalSchema = insertGoalSchema.partial();
export const updateGoalItemSchema = insertGoalItemSchema.partial();
export const updateDailyTransactionSchema = insertDailyTransactionSchema.partial();
export const updatePartnerInviteSchema = insertPartnerInviteSchema.partial();
export const updateUserSettingsSchema = insertUserSettingsSchema.partial();

// Planning update schemas
export const updateRecurringTransactionSchema = insertRecurringTransactionSchema.partial();
export const updateBudgetForecastSchema = insertBudgetForecastSchema.partial();
export const updateSavingsPlanSchema = insertSavingsPlanSchema.partial();

// Onboarding schema for API validation
export const updateOnboardingSchema = z.object({
  hasSeenWelcomeTour: z.boolean().optional(),
  hasCreatedFirstPartner: z.boolean().optional(),
  hasSetupTelegram: z.boolean().optional(),
  hasCreatedFirstGoal: z.boolean().optional(),
  completedAt: z.string().datetime().optional(),
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;

export type Partner = typeof partners.$inferSelect;
export type InsertPartner = z.infer<typeof insertPartnerSchema>;
export type UpdatePartner = z.infer<typeof updatePartnerSchema>;

export type Couple = typeof couples.$inferSelect;
export type InsertCouple = z.infer<typeof insertCoupleSchema>;
export type UpdateCouple = z.infer<typeof updateCoupleSchema>;

export type Goal = typeof goals.$inferSelect;
export type InsertGoal = z.infer<typeof insertGoalSchema>;
export type UpdateGoal = z.infer<typeof updateGoalSchema>;

export type GoalItem = typeof goalItems.$inferSelect;
export type InsertGoalItem = z.infer<typeof insertGoalItemSchema>;
export type UpdateGoalItem = z.infer<typeof updateGoalItemSchema>;

export type DailyTransaction = typeof dailyTransactions.$inferSelect;
export type InsertDailyTransaction = z.infer<typeof insertDailyTransactionSchema>;
export type UpdateDailyTransaction = z.infer<typeof updateDailyTransactionSchema>;

export type PartnerInvite = typeof partnerInvites.$inferSelect;
export type InsertPartnerInvite = z.infer<typeof insertPartnerInviteSchema>;
export type UpdatePartnerInvite = z.infer<typeof updatePartnerInviteSchema>;

export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = z.infer<typeof insertUserSettingsSchema>;
export type UpdateUserSettings = z.infer<typeof updateUserSettingsSchema>;

// Planning types - Enterprise-grade typing
export type RecurringTransaction = typeof recurringTransactions.$inferSelect;
export type InsertRecurringTransaction = z.infer<typeof insertRecurringTransactionSchema>;
export type UpdateRecurringTransaction = z.infer<typeof updateRecurringTransactionSchema>;

export type BudgetForecast = typeof budgetForecasts.$inferSelect;
export type InsertBudgetForecast = z.infer<typeof insertBudgetForecastSchema>;
export type UpdateBudgetForecast = z.infer<typeof updateBudgetForecastSchema>;

export type SavingsPlan = typeof savingsPlans.$inferSelect;
export type InsertSavingsPlan = z.infer<typeof insertSavingsPlanSchema>;
export type UpdateSavingsPlan = z.infer<typeof updateSavingsPlanSchema>;

// Extended types with relations
export type GoalWithItems = Goal & {
  items: GoalItem[];
};

export type PartnerWithInvites = Partner & {
  sentInvites: PartnerInvite[];
};
