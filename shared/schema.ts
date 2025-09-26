import { pgTable, text, serial, integer, boolean, timestamp, decimal, uuid, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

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

// Update schemas
export const updateUserSchema = insertUserSchema.partial();
export const updatePartnerSchema = insertPartnerSchema.partial();
export const updateCoupleSchema = insertCoupleSchema.partial();
export const updateGoalSchema = insertGoalSchema.partial();
export const updateGoalItemSchema = insertGoalItemSchema.partial();
export const updateDailyTransactionSchema = insertDailyTransactionSchema.partial();
export const updatePartnerInviteSchema = insertPartnerInviteSchema.partial();
export const updateUserSettingsSchema = insertUserSettingsSchema.partial();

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

// Extended types with relations
export type GoalWithItems = Goal & {
  items: GoalItem[];
};

export type PartnerWithInvites = Partner & {
  sentInvites: PartnerInvite[];
};
