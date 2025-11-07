import { pgTable, text, serial, integer, boolean, timestamp, decimal, uuid, varchar, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations, sql } from "drizzle-orm";

// ====================== USER-CENTRIC ARCHITECTURE ======================
// Users table - now includes financial data directly
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  
  // User profile
  name: text("name").notNull(), // User's display name
  
  // Financial data (moved from partners)
  activeIncome: decimal("active_income", { precision: 10, scale: 2 }).default("0"),
  passiveIncome: decimal("passive_income", { precision: 10, scale: 2 }).default("0"),
  investmentReturns: decimal("investment_returns", { precision: 10, scale: 2 }).default("0"),
  basicExpenses: decimal("basic_expenses", { precision: 10, scale: 2 }).default("0"),
  personalExpenses: decimal("personal_expenses", { precision: 10, scale: 2 }).default("0"),
  investments: decimal("investments", { precision: 10, scale: 2 }).default("0"),
  
  // Telegram integration
  telegramId: text("telegram_id").unique(), // Telegram ID для привязки
  authToken: text("auth_token").unique(), // Уникальный токен для авторизации в Telegram
  
  // Account status
  isEmailVerified: boolean("is_email_verified").default(false),
  
  // Onboarding tracking fields
  hasSeenWelcomeTour: boolean("has_seen_welcome_tour").default(false),
  hasCreatedFirstPartner: boolean("has_created_first_partner").default(false), // DEPRECATED: will be removed
  hasSetupTelegram: boolean("has_setup_telegram").default(false),
  hasCreatedFirstGoal: boolean("has_created_first_goal").default(false),
  onboardingCompletedAt: timestamp("onboarding_completed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ⚠️ DEPRECATED: Partners table - kept for backward compatibility during migration
// Will be removed after all data is migrated to users table
export const partners = pgTable("partners", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  color: text("color").notNull(), // 'blue' or 'pink' - DEPRECATED
  activeIncome: decimal("active_income", { precision: 10, scale: 2 }).default("0"),
  passiveIncome: decimal("passive_income", { precision: 10, scale: 2 }).default("0"),
  investmentReturns: decimal("investment_returns", { precision: 10, scale: 2 }).default("0"),
  basicExpenses: decimal("basic_expenses", { precision: 10, scale: 2 }).default("0"),
  personalExpenses: decimal("personal_expenses", { precision: 10, scale: 2 }).default("0"),
  investments: decimal("investments", { precision: 10, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Couples table - links two users together
export const couples = pgTable("couples", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based references (correct architecture)
  userAId: integer("user_a_id").references(() => users.id, { onDelete: "cascade" }),
  userBId: integer("user_b_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based references (for backward compatibility)
  partnerAId: integer("partner_a_id").references(() => partners.id, { onDelete: "cascade" }),
  partnerBId: integer("partner_b_id").references(() => partners.id, { onDelete: "cascade" }),
  
  status: text("status").notNull().default("active"), // 'active', 'inactive', 'pending'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Goals - correctly tied to couples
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

// Goal Items - basic details (contributions tracked separately)
export const goalItems = pgTable("goal_items", {
  id: serial("id").primaryKey(),
  goalId: integer("goal_id").references(() => goals.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  cost: decimal("cost", { precision: 10, scale: 2 }).notNull(),
  icon: text("icon").default("Package"),
  
  // DEPRECATED: hardcoded partner contributions (for backward compatibility)
  partnerAContribution: decimal("partner_a_contribution", { precision: 10, scale: 2 }).default("0"),
  partnerBContribution: decimal("partner_b_contribution", { precision: 10, scale: 2 }).default("0"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// NEW: Goal contributions - user-based contributions
export const goalContributions = pgTable("goal_contributions", {
  id: serial("id").primaryKey(),
  goalItemId: integer("goal_item_id").references(() => goalItems.id, { onDelete: "cascade" }).notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Daily Transactions - now tied to users
export const dailyTransactions = pgTable("daily_transactions", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based ownership (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  date: text("date").notNull(), // YYYY-MM-DD format
  type: text("type").notNull(), // 'income' or 'expense'
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // Всегда в USD
  description: text("description").notNull(),
  category: text("category"), // optional category
  status: text("status").notNull().default("pending"), // 'pending', 'confirmed', 'rejected'
  originalCurrency: text("original_currency").default("USD"), // USD или RUB или IDR
  originalAmount: decimal("original_amount", { precision: 10, scale: 2 }), // Исходная сумма до конвертации
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 4 }), // Курс конвертации на момент записи
  
  // Gmail import tracking
  merchantName: text("merchant_name"), // Название мерчанта из письма (например, "YASA SEGARA BENGIAT RE")
  source: text("source").default("manual"), // 'manual' | 'telegram' | 'gmail_import' | 'receipt_ocr'
  needsReview: boolean("needs_review").default(false), // Требует ли транзакция проверки пользователем
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// DEPRECATED: Partner Invites - kept for backward compatibility during migration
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

// NEW: User Invites - user-centric invitation system
export const userInvites = pgTable("user_invites", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(), // Уникальный токен для ссылки
  inviterUserId: integer("inviter_user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  inviterName: text("inviter_name").notNull(), // Имя приглашающего
  inviteeEmail: text("invitee_email"), // Опциональный email приглашаемого
  inviteeName: text("invitee_name"), // Опциональное имя приглашаемого  
  status: text("status").notNull().default("pending"), // 'pending', 'accepted', 'expired'
  expiresAt: timestamp("expires_at").notNull(), // Время истечения приглашения
  acceptedAt: timestamp("accepted_at"), // Время принятия приглашения
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User settings - now tied to users directly
export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based settings (correct architecture)
  // NOTE: .unique() constraint removed temporarily for migration - will be added back after data migration
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }).unique(),
  
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }),
  
  // Privacy controls
  hideIncomeFromPartner: boolean("hide_income_from_partner").default(false),
  showOnlyExpensesToPartner: boolean("show_only_expenses_to_partner").default(false),
  
  // Notification preferences
  enableTelegramNotifications: boolean("enable_telegram_notifications").default(true),
  enableEmailNotifications: boolean("enable_email_notifications").default(true),
  
  // Tier preferences
  tier: varchar("tier", { length: 20 }).notNull().default("basic"), // 'basic' or 'advanced'
  
  // Currency preference
  preferredCurrency: varchar("preferred_currency", { length: 3 }).notNull().default("USD"), // 'USD', 'RUB', 'IDR'
  
  // Audit fields
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Tier must be either 'basic' or 'advanced'
  tierConstraint: sql`CHECK (${table.tier} IN ('basic', 'advanced'))`,
}));

// ====================== SMART CATEGORIES SECTION ======================
// System for intelligent category auto-detection and user learning

// User-defined categories with auto-detection rules
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }), // Nullable for system categories
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }), // Nullable for system categories
  
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  name: varchar("name", { length: 50 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 30 }).default("Package"), // Lucide icon name
  color: varchar("color", { length: 20 }).default("#3b82f6"), // Hex color code
  type: varchar("type", { length: 20 }).notNull().default("expense"), // income, expense, investment
  isSystem: boolean("is_system").default(false), // Predefined vs user-created
  isActive: boolean("is_active").default(true),
  usageCount: integer("usage_count").default(0), // For popularity ranking
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
// NOTE: systemCategoryConstraint temporarily removed for migration
// Will be restored after data migration completes
// }, (table) => ({
//   systemCategoryConstraint: sql`CHECK ((${table.isSystem} = true AND ${table.userId} IS NULL AND ${table.partnerId} IS NULL) OR (${table.isSystem} = false AND (${table.userId} IS NOT NULL OR ${table.partnerId} IS NOT NULL)))`,
// }));

// Classification rules for automatic category detection
export const categoryRules = pgTable("category_rules", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "cascade" }).notNull(),
  keywords: text("keywords").array().notNull(), // Array of keywords to match
  pattern: text("pattern"), // Optional regex pattern for advanced matching
  priority: integer("priority").default(1), // Higher priority rules checked first
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }).default("0.75"), // 0.0-1.0
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User category learning statistics for improving accuracy
export const userCategoryStats = pgTable("user_category_stats", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based stats (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "cascade" }).notNull(),
  keyword: varchar("keyword", { length: 100 }).notNull(),
  correctPredictions: integer("correct_predictions").default(0),
  totalPredictions: integer("total_predictions").default(0),
  accuracyRate: decimal("accuracy_rate", { precision: 5, scale: 2 }).default("0.00"), // 0.00-100.00%
  lastUsed: timestamp("last_used").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ====================== PLANNING SECTION ======================
// Secure planning tables with enterprise-grade dual ownership verification

export const recurringTransactions = pgTable("recurring_transactions", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  
  // Transaction details
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // USD amount
  category: varchar("category", { length: 50 }).notNull(), // income, expense, investment
  type: varchar("type", { length: 20 }).notNull(), // monthly, weekly, yearly, custom
  
  // Recurrence settings
  frequency: integer("frequency").notNull().default(1), // Every N periods
  dayOfMonth: integer("day_of_month"), // For monthly: 1-31, e.g., 5, 20 for dividends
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
  
  // Smart notifications - expected vs actual
  requiresConfirmation: boolean("requires_confirmation").default(false), // Ask user to confirm amount
  lastConfirmedAmount: decimal("last_confirmed_amount", { precision: 10, scale: 2 }), // Last actual amount
  lastConfirmedDate: date("last_confirmed_date"), // When it was last confirmed
});

export const budgetForecasts = pgTable("budget_forecasts", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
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
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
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

export const futurePurchases = pgTable("future_purchases", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  
  // Purchase details
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(), // USD
  
  // Timeline - OPTIONAL! If set, goes to "Planned", if null, goes to "Wishlist"
  targetDate: date("target_date"), // Nullable - key feature!
  
  // Metadata
  isActive: boolean("is_active").default(true),
  isPurchased: boolean("is_purchased").default(false), // Mark as completed
  purchasedAt: timestamp("purchased_at"),
  tags: text("tags").array().default(sql`ARRAY[]::text[]`),
  notes: text("notes"),
});

// Purchase Notifications tracking table - prevents spam and duplicates
export const purchaseNotifications = pgTable("purchase_notifications", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow(),
  
  // References
  purchaseId: integer("purchase_id").notNull().references(() => futurePurchases.id, { onDelete: "cascade" }),
  
  // NEW: User-based notifications (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  // Notification details
  notificationType: varchar("notification_type", { length: 20 }).notNull(), // '3_days', '1_day', 'same_day'
  scheduledFor: date("scheduled_for").notNull(), // When it should be sent (for idempotency)
  sentAt: timestamp("sent_at"), // null = not sent yet
  success: boolean("success").default(false),
  errorMessage: text("error_message"),
});

// ===================== BUDGET LIMITS SECTION =====================
// System for setting spending limits per category and tracking overages

export const budgetLimits = pgTable("budget_limits", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
  
  // Limit configuration
  monthlyLimit: decimal("monthly_limit", { precision: 12, scale: 2 }).notNull(), // USD
  period: varchar("period", { length: 20 }).notNull().default("monthly"), // monthly, weekly, daily
  
  // Tracking and status
  currentSpent: decimal("current_spent", { precision: 12, scale: 2 }).default("0.00"),
  percentageUsed: decimal("percentage_used", { precision: 5, scale: 2 }).default("0.00"), // 0-100%
  lastResetDate: date("last_reset_date").notNull().default(sql`CURRENT_DATE`),
  
  // Alert configuration
  warningThreshold: integer("warning_threshold").default(80), // Warn at 80%
  alertThreshold: integer("alert_threshold").default(100), // Alert at 100%
  lastWarningAt: timestamp("last_warning_at"),
  lastAlertAt: timestamp("last_alert_at"),
  
  // Notifications settings
  enableTelegramNotifications: boolean("enable_telegram_notifications").default(true),
  enableEmailNotifications: boolean("enable_email_notifications").default(false),
  
  // Status and metadata
  isActive: boolean("is_active").default(true),
  notes: text("notes"),
});

// ====================== WALLETS & CAPITAL SECTION ======================
// System for tracking user's capital across different wallets

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // For shared couple access
  name: varchar("name", { length: 100 }).notNull(), // e.g., "Крипта", "Рублёвая карта"
  type: varchar("type", { length: 20 }).notNull().default("card"), // card, crypto, cash
  currency: varchar("currency", { length: 3 }).notNull().default("USD"), // USD, RUB, etc.
  balance: decimal("balance", { precision: 12, scale: 2 }).notNull().default("0.00"), // Balance in wallet's currency
  balanceUsd: decimal("balance_usd", { precision: 12, scale: 2 }).notNull().default("0.00"), // Auto-converted to USD
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const calibrations = pgTable("calibrations", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  walletId: integer("wallet_id").references(() => wallets.id, { onDelete: "cascade" }), // null = total capital calibration
  date: text("date").notNull(), // YYYY-MM-DD format
  actualBalance: decimal("actual_balance", { precision: 12, scale: 2 }).notNull(), // What user says they have
  expectedBalance: decimal("expected_balance", { precision: 12, scale: 2 }).notNull(), // What system calculated
  difference: decimal("difference", { precision: 12, scale: 2 }).notNull(), // actual - expected
  currency: varchar("currency", { length: 3 }).notNull().default("USD"),
  unaccountedTransactionId: integer("unaccounted_transaction_id").references(() => dailyTransactions.id, { onDelete: "set null" }), // Created "Неучтённые расходы" transaction
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ====================== GAMIFICATION SECTION ======================
// System for achievements, challenges, and activity streaks

export const achievements = pgTable("achievements", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  // Achievement details
  type: varchar("type", { length: 50 }).notNull(), // first_transaction, 7_day_streak, savings_goal_100, budget_master, etc.
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 30 }).default("Trophy"),
  
  // Progress tracking
  targetValue: integer("target_value").notNull(), // Target to unlock achievement
  currentValue: integer("current_value").default(0), // Current progress
  isUnlocked: boolean("is_unlocked").default(false),
  unlockedAt: timestamp("unlocked_at"),
  
  // Metadata
  category: varchar("category", { length: 30 }).notNull(), // transactions, savings, budgets, streaks
  difficulty: varchar("difficulty", { length: 20 }).default("medium"), // easy, medium, hard, legendary
  points: integer("points").default(10), // Reward points for gamification
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const challenges = pgTable("challenges", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  // Challenge details
  type: varchar("type", { length: 50 }).notNull(), // no_coffee_7_days, save_100_this_month, reduce_food_20_percent
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 30 }).default("Target"),
  
  // Challenge parameters
  targetValue: decimal("target_value", { precision: 10, scale: 2 }).notNull(), // Target amount or count
  currentValue: decimal("current_value", { precision: 10, scale: 2 }).default("0.00"),
  category: varchar("category", { length: 50 }), // Category to track (optional)
  
  // Timeline
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  
  // Status
  status: varchar("status", { length: 20 }).default("active"), // active, completed, failed, cancelled
  isCompleted: boolean("is_completed").default(false),
  completedAt: timestamp("completed_at"),
  
  // Rewards
  rewardPoints: integer("reward_points").default(50),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const activityStreaks = pgTable("activity_streaks", {
  id: serial("id").primaryKey(),
  
  // NEW: User-based ownership (correct architecture)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // DEPRECATED: Partner-based (for backward compatibility)
  partnerId: integer("partner_id").references(() => partners.id, { onDelete: "cascade" }),
  
  // Streak type
  type: varchar("type", { length: 50 }).notNull(), // daily_logging, weekly_budgeting, monthly_review
  
  // Streak tracking
  currentStreak: integer("current_streak").default(0), // Current consecutive days/weeks
  longestStreak: integer("longest_streak").default(0), // All-time best streak
  lastActivityDate: date("last_activity_date"), // Last day user was active
  
  // Metadata
  totalActiveDays: integer("total_active_days").default(0), // Total count
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Analytics Events - for basic metrics tracking
export const analyticsEvents = pgTable("analytics_events", {
  id: serial("id").primaryKey(),
  
  // Event tracking
  eventName: varchar("event_name", { length: 100 }).notNull(), // e.g., "user_login", "transaction_created"
  eventType: varchar("event_type", { length: 50 }).notNull(), // e.g., "user_action", "system_event"
  
  // User context (optional)
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // Event metadata (JSON)
  metadata: text("metadata"), // JSON string with additional event data
  
  // Request context
  ipAddress: varchar("ip_address", { length: 45 }), // IPv4 or IPv6
  userAgent: text("user_agent"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Subscriptions - for premium features
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  
  // User ownership
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Subscription details
  plan: varchar("plan", { length: 50 }).notNull(), // 'basic' or 'premium'
  status: varchar("status", { length: 50 }).notNull().default("active"), // 'active', 'cancelled', 'expired', 'past_due'
  
  // Payment details
  paymentProvider: varchar("payment_provider", { length: 50 }), // 'telegram_payments', 'cryptobot'
  paymentId: varchar("payment_id", { length: 255 }), // External payment ID
  amount: decimal("amount", { precision: 10, scale: 2 }), // Subscription amount
  currency: varchar("currency", { length: 10 }).default("USD"), // Payment currency
  
  // Subscription period
  startDate: timestamp("start_date").defaultNow(),
  endDate: timestamp("end_date"), // NULL for active recurring subscriptions
  nextBillingDate: timestamp("next_billing_date"),
  
  // Cancellation tracking
  cancelledAt: timestamp("cancelled_at"),
  cancellationReason: text("cancellation_reason"),
  
  // Metadata
  metadata: text("metadata"), // JSON string with additional subscription data
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Password Reset Tokens - for password recovery via Telegram
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  
  // User ownership
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Token details
  token: varchar("token", { length: 64 }).unique().notNull(), // Random secure token
  expiresAt: timestamp("expires_at").notNull(), // Token expiration time (e.g., 1 hour)
  used: boolean("used").default(false).notNull(), // Whether token has been used
  
  // IP tracking for security
  requestIp: varchar("request_ip", { length: 45 }), // IP that requested reset
  usedIp: varchar("used_ip", { length: 45 }), // IP that used the token
  
  createdAt: timestamp("created_at").defaultNow(),
  usedAt: timestamp("used_at"),
});

// ====================== GMAIL IMPORT SECTION ======================

// Merchant Categories - автоматическое присвоение категорий на основе истории
export const merchantCategories = pgTable("merchant_categories", {
  id: serial("id").primaryKey(),
  
  // User ownership
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Merchant info
  merchantName: text("merchant_name").notNull(), // Нормализованное название мерчанта
  merchantNameOriginal: text("merchant_name_original").notNull(), // Оригинальное название из письма
  
  // Category assignment
  categoryName: text("category_name").notNull(), // Присвоенная категория
  
  // Usage tracking
  usageCount: integer("usage_count").default(1).notNull(), // Сколько раз использовалась
  lastUsedAt: timestamp("last_used_at").defaultNow(),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Gmail Import Log - отслеживание импортированных писем
export const gmailImportLog = pgTable("gmail_import_log", {
  id: serial("id").primaryKey(),
  
  // User ownership
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Email identification
  emailId: text("email_id").unique().notNull(), // Уникальный Gmail message ID
  emailSubject: text("email_subject"), // Тема письма
  emailFrom: text("email_from"), // От кого письмо
  emailDate: timestamp("email_date"), // Дата письма
  
  // Raw email content for debugging
  rawEmailContent: text("raw_email_content"), // Оригинальный текст письма
  
  // Parsed data
  parsedAmount: decimal("parsed_amount", { precision: 10, scale: 2 }), // Распарсенная сумма
  parsedCurrency: text("parsed_currency"), // Распарсенная валюта (IDR, USD, etc)
  parsedMerchant: text("parsed_merchant"), // Распарсенное название мерчанта
  parsedDate: timestamp("parsed_date"), // Распарсенная дата транзакции
  parsedCategory: text("parsed_category"), // AI-предложенная категория
  
  // Processing status
  status: text("status").default("pending").notNull(), // 'pending', 'processed', 'failed', 'skipped'
  errorMessage: text("error_message"), // Сообщение об ошибке, если не удалось обработать
  
  // Link to created transaction
  transactionId: integer("transaction_id").references(() => dailyTransactions.id, { onDelete: "set null" }),
  
  // AI parsing metadata
  aiModel: text("ai_model"), // Какая модель использовалась для парсинга
  aiConfidence: decimal("ai_confidence", { precision: 5, scale: 2 }), // Уверенность AI в распознавании (0-100%)
  
  createdAt: timestamp("created_at").defaultNow(),
  processedAt: timestamp("processed_at"),
});

// Statement Uploads - отслеживание загруженных банковских выписок
export const statementUploads = pgTable("statement_uploads", {
  id: serial("id").primaryKey(),
  
  // User ownership
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  coupleId: integer("couple_id").references(() => couples.id, { onDelete: "cascade" }), // Couple isolation
  
  // File information
  fileName: text("file_name").notNull(), // Оригинальное имя файла
  fileSize: integer("file_size").notNull(), // Размер файла в байтах
  fileType: text("file_type").notNull(), // MIME type: application/pdf, text/csv, etc.
  filePath: text("file_path").notNull(), // Путь к сохраненному файлу
  
  // Bank information
  bankName: text("bank_name"), // Название банка (определенное AI)
  statementPeriod: text("statement_period"), // Период выписки (например "Jan 2025")
  
  // Processing status
  status: text("status").default("pending").notNull(), // 'pending', 'processing', 'completed', 'failed'
  errorMessage: text("error_message"), // Сообщение об ошибке
  
  // Processing results
  parsedTransactionsCount: integer("parsed_transactions_count").default(0), // Сколько транзакций распарсено
  createdTransactionsCount: integer("created_transactions_count").default(0), // Сколько транзакций создано
  skippedTransactionsCount: integer("skipped_transactions_count").default(0), // Сколько пропущено (дубликаты)
  parsedData: text("parsed_data"), // JSON с результатами анализа (транзакции с категориями)
  
  // AI parsing metadata
  aiModel: text("ai_model"), // Модель AI для парсинга
  aiProcessingTime: integer("ai_processing_time"), // Время обработки в миллисекундах
  
  createdAt: timestamp("created_at").defaultNow(),
  processedAt: timestamp("processed_at"),
});

// ====================== API KEYS (BYOK) SECTION ======================
// Bring Your Own Key - пользователи могут использовать свои API ключи

// User API Keys - пользовательские ключи для AI сервисов
export const userApiKeys = pgTable("user_api_keys", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  service: varchar("service", { length: 50 }).notNull(), // 'anthropic', 'openai', 'gmail'
  apiKey: text("api_key").notNull(), // Encrypted API key
  encryptionIv: text("encryption_iv"), // Initialization Vector for AES-256-GCM
  encryptionTag: text("encryption_tag"), // Authentication Tag for AES-256-GCM
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Уникальная комбинация userId + service
  uniqueUserService: sql`UNIQUE(${table.userId}, ${table.service})`,
}));

// Service API Keys - системные ключи (fallback для всех пользователей)
export const serviceApiKeys = pgTable("service_api_keys", {
  id: serial("id").primaryKey(),
  service: varchar("service", { length: 50 }).notNull().unique(), // 'anthropic', 'openai'
  apiKey: text("api_key").notNull(), // Зашифрован на уровне приложения
  isActive: boolean("is_active").default(true).notNull(),
  usageLimit: integer("usage_limit"), // Опционально: лимит использования
  description: text("description"), // Описание (например: "Общий ключ для всех пользователей")
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ====================== RELATIONS ======================

export const usersRelations = relations(users, ({ many }) => ({
  // DEPRECATED: partner relation (for backward compatibility)
  partner: many(partners),
  
  // Transactions and financial data
  dailyTransactions: many(dailyTransactions),
  recurringTransactions: many(recurringTransactions),
  wallets: many(wallets),
  budgetLimits: many(budgetLimits),
  
  // Goals and planning
  goalContributions: many(goalContributions),
  futurePurchases: many(futurePurchases),
  savingsPlans: many(savingsPlans),
  
  // Gamification
  achievements: many(achievements),
  challenges: many(challenges),
  activityStreaks: many(activityStreaks),
  
  // Subscriptions
  subscriptions: many(subscriptions),
}));

// DEPRECATED: Partners relations (for backward compatibility)
export const partnersRelations = relations(partners, ({ many, one }) => ({
  user: one(users, {
    fields: [partners.userId],
    references: [users.id],
  }),
  dailyTransactions: many(dailyTransactions),
  settings: one(userSettings),
}));

export const couplesRelations = relations(couples, ({ one }) => ({
  // NEW: User-based relations (correct architecture)
  userA: one(users, {
    fields: [couples.userAId],
    references: [users.id],
    relationName: "userA",
  }),
  userB: one(users, {
    fields: [couples.userBId],
    references: [users.id],
    relationName: "userB",
  }),
  
  // DEPRECATED: Partner-based relations (for backward compatibility)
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

export const goalItemsRelations = relations(goalItems, ({ one, many }) => ({
  goal: one(goals, {
    fields: [goalItems.goalId],
    references: [goals.id],
  }),
  contributions: many(goalContributions),
}));

export const goalContributionsRelations = relations(goalContributions, ({ one }) => ({
  goalItem: one(goalItems, {
    fields: [goalContributions.goalItemId],
    references: [goalItems.id],
  }),
  user: one(users, {
    fields: [goalContributions.userId],
    references: [users.id],
  }),
}));

export const dailyTransactionsRelations = relations(dailyTransactions, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [dailyTransactions.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [dailyTransactions.partnerId],
    references: [partners.id],
  }),
}));

// NEW: User invites relations (user-centric)
export const userInvitesRelations = relations(userInvites, ({ one }) => ({
  inviterUser: one(users, {
    fields: [userInvites.inviterUserId],
    references: [users.id],
  }),
}));

// DEPRECATED: Partner invites relations (for backward compatibility)
export const partnerInvitesRelations = relations(partnerInvites, ({ one }) => ({
  inviterPartner: one(partners, {
    fields: [partnerInvites.inviterPartnerId],
    references: [partners.id],
  }),
}));

export const userSettingsRelations = relations(userSettings, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [userSettings.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [userSettings.partnerId],
    references: [partners.id],
  }),
  
  couple: one(couples, {
    fields: [userSettings.coupleId],
    references: [couples.id],
  }),
}));

// Smart Categories Relations
export const categoriesRelations = relations(categories, ({ one, many }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [categories.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [categories.partnerId],
    references: [partners.id],
  }),
  
  couple: one(couples, {
    fields: [categories.coupleId],
    references: [couples.id],
  }),
  rules: many(categoryRules),
  stats: many(userCategoryStats),
}));

export const categoryRulesRelations = relations(categoryRules, ({ one }) => ({
  category: one(categories, {
    fields: [categoryRules.categoryId],
    references: [categories.id],
  }),
}));

export const userCategoryStatsRelations = relations(userCategoryStats, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [userCategoryStats.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [userCategoryStats.partnerId],
    references: [partners.id],
  }),
  
  category: one(categories, {
    fields: [userCategoryStats.categoryId],
    references: [categories.id],
  }),
}));

// Planning Relations
export const recurringTransactionsRelations = relations(recurringTransactions, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [recurringTransactions.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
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
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [budgetForecasts.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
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
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [savingsPlans.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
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

export const futurePurchasesRelations = relations(futurePurchases, ({ one, many }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [futurePurchases.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [futurePurchases.partnerId],
    references: [partners.id],
  }),
  
  couple: one(couples, {
    fields: [futurePurchases.coupleId],
    references: [couples.id],
  }),
  notifications: many(purchaseNotifications),
}));

export const purchaseNotificationsRelations = relations(purchaseNotifications, ({ one }) => ({
  purchase: one(futurePurchases, {
    fields: [purchaseNotifications.purchaseId],
    references: [futurePurchases.id],
  }),
  
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [purchaseNotifications.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [purchaseNotifications.partnerId],
    references: [partners.id],
  }),
}));

export const budgetLimitsRelations = relations(budgetLimits, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [budgetLimits.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [budgetLimits.partnerId],
    references: [partners.id],
  }),
  
  couple: one(couples, {
    fields: [budgetLimits.coupleId],
    references: [couples.id],
  }),
  category: one(categories, {
    fields: [budgetLimits.categoryId],
    references: [categories.id],
  }),
}));

// Wallets & Calibrations Relations
export const walletsRelations = relations(wallets, ({ one, many }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [wallets.partnerId],
    references: [partners.id],
  }),
  
  calibrations: many(calibrations),
}));

export const calibrationsRelations = relations(calibrations, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [calibrations.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [calibrations.partnerId],
    references: [partners.id],
  }),
  
  wallet: one(wallets, {
    fields: [calibrations.walletId],
    references: [wallets.id],
  }),
  unaccountedTransaction: one(dailyTransactions, {
    fields: [calibrations.unaccountedTransactionId],
    references: [dailyTransactions.id],
  }),
}));

// Gamification Relations
export const achievementsRelations = relations(achievements, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [achievements.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [achievements.partnerId],
    references: [partners.id],
  }),
}));

export const challengesRelations = relations(challenges, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [challenges.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [challenges.partnerId],
    references: [partners.id],
  }),
}));

export const activityStreaksRelations = relations(activityStreaks, ({ one }) => ({
  // NEW: User-based relation (correct architecture)
  user: one(users, {
    fields: [activityStreaks.userId],
    references: [users.id],
  }),
  
  // DEPRECATED: Partner-based relation (for backward compatibility)
  partner: one(partners, {
    fields: [activityStreaks.partnerId],
    references: [partners.id],
  }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, {
    fields: [subscriptions.userId],
    references: [users.id],
  }),
}));

// ====================== INSERT SCHEMAS ======================

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().min(2, "Имя должно содержать минимум 2 символа"),
  email: z.string().email("Неверный формат email"),
  passwordHash: z.string().min(8, "Пароль должен содержать минимум 8 символов"),
  
  // Financial fields validation
  activeIncome: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => parseFloat(val) >= 0 && parseFloat(val) <= 99999999.99, 
      "Активный доход должен быть от 0 до $99,999,999.99")
    .optional()
    .default("0"),
  passiveIncome: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => parseFloat(val) >= 0 && parseFloat(val) <= 99999999.99, 
      "Пассивный доход должен быть от 0 до $99,999,999.99")
    .optional()
    .default("0"),
  investmentReturns: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => parseFloat(val) >= 0 && parseFloat(val) <= 99999999.99, 
      "Инвестиционная доходность должна быть от 0 до $99,999,999.99")
    .optional()
    .default("0"),
  basicExpenses: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => parseFloat(val) >= 0 && parseFloat(val) <= 99999999.99, 
      "Базовые расходы должны быть от 0 до $99,999,999.99")
    .optional()
    .default("0"),
  personalExpenses: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => parseFloat(val) >= 0 && parseFloat(val) <= 99999999.99, 
      "Личные расходы должны быть от 0 до $99,999,999.99")
    .optional()
    .default("0"),
  investments: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => parseFloat(val) >= 0 && parseFloat(val) <= 99999999.99, 
      "Инвестиции должны быть от 0 до $99,999,999.99")
    .optional()
    .default("0"),
});

// DEPRECATED: Partner insert schema (for backward compatibility)
export const insertPartnerSchema = createInsertSchema(partners).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().min(2, "Имя должно содержать минимум 2 символа"),
  activeIncome: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  passiveIncome: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  investmentReturns: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  basicExpenses: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  personalExpenses: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  investments: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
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

export const insertGoalContributionSchema = createInsertSchema(goalContributions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  userId: z.number().positive("User ID обязателен"),
  goalItemId: z.number().positive("Goal Item ID обязателен"),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы"),
});

export const insertDailyTransactionSchema = createInsertSchema(dailyTransactions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  amount: z.number()
    .positive("Сумма должна быть положительной")
    .max(99999999.99, "Максимальная сумма $99,999,999.99")
    .finite("Сумма должна быть конечным числом"),
  originalAmount: z.number()
    .positive("Оригинальная сумма должна быть положительной")
    .max(99999999.99, "Максимальная оригинальная сумма $99,999,999.99")
    .finite("Оригинальная сумма должна быть конечным числом")
    .optional()
    .transform(val => val?.toString()),
  exchangeRate: z.number()
    .positive("Курс обмена должен быть положительным")
    .min(0.001, "Минимальный курс обмена 0.001")
    .max(10000, "Максимальный курс обмена 10,000")
    .finite("Курс обмена должен быть конечным числом")
    .optional()
    .transform(val => val?.toString()),
  originalCurrency: z.string()
    .regex(/^[A-Z]{3}$/, "Код валюты должен содержать 3 заглавные буквы (например: USD, EUR, RUB)")
    .optional()
    .default("USD"),
});

// DEPRECATED: Partner invites schema (for backward compatibility)
export const insertPartnerInviteSchema = createInsertSchema(partnerInvites).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  token: z.string().min(1, "Токен обязателен"),
  inviterName: z.string().min(1, "Имя приглашающего обязательно"),
  status: z.enum(["pending", "accepted", "expired"]).default("pending"),
});

// NEW: User invites schema
export const insertUserInviteSchema = insertPartnerInviteSchema;

export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  tier: z.enum(["basic", "advanced"], { message: "Выберите тариф: basic или advanced" }).default("basic"),
  preferredCurrency: z.enum(["USD", "RUB", "IDR"], { message: "Выберите валюту" }).default("USD"),
});

// Smart Categories insert schemas
export const insertCategorySchema = createInsertSchema(categories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().min(1, "Название категории обязательно").max(50, "Название слишком длинное"),
  type: z.enum(["income", "expense", "investment"], { message: "Выберите тип категории" }),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Неверный формат цвета").optional(),
  icon: z.string().max(30, "Название иконки слишком длинное").optional(),
});

export const insertCategoryRuleSchema = createInsertSchema(categoryRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  keywords: z.array(z.string().min(1, "Ключевое слово не может быть пустым")).min(1, "Минимум одно ключевое слово"),
  priority: z.number().min(1, "Приоритет должен быть больше 0").max(100, "Максимальный приоритет 100"),
  confidenceScore: z.string().regex(/^(0|1|0\.\d{1,2})$/, "Неверный формат уверенности (0.00-1.00)"),
});

export const insertUserCategoryStatsSchema = createInsertSchema(userCategoryStats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  keyword: z.string().min(1, "Ключевое слово обязательно").max(100, "Ключевое слово слишком длинное"),
  correctPredictions: z.number().min(0, "Количество правильных предсказаний не может быть отрицательным"),
  totalPredictions: z.number().min(0, "Общее количество предсказаний не может быть отрицательным"),
});

export const insertRecurringTransactionSchema = createInsertSchema(recurringTransactions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  title: z.string().min(1, "Название обязательно").max(100, "Название слишком длинное"),
  amount: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы (например: 1500.00)")
    .refine(val => {
      const num = parseFloat(val);
      return num > 0 && num <= 99999999.99;
    }, "Сумма должна быть от $0.01 до $99,999,999.99"),
  category: z.enum(["income", "expense", "investment"], { message: "Выберите категорию" }),
  type: z.enum(["monthly", "weekly", "yearly", "custom"], { message: "Выберите тип повтора" }),
  frequency: z.number()
    .min(1, "Частота должна быть больше 0")
    .max(365, "Максимальная частота 365 раз")
    .int("Частота должна быть целым числом"),
  startDate: z.string()
    .min(1, "Дата начала обязательна")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD"),
  nextOccurrence: z.string()
    .min(1, "Дата следующего повтора обязательна")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD"),
  originalCurrency: z.string()
    .regex(/^[A-Z]{3}$/, "Код валюты должен содержать 3 заглавные буквы")
    .optional()
    .default("USD"),
  originalAmount: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат оригинальной суммы")
    .refine(val => {
      const num = parseFloat(val);
      return num > 0 && num <= 99999999.99;
    }, "Оригинальная сумма должна быть от $0.01 до $99,999,999.99")
    .optional(),
  exchangeRate: z.string()
    .regex(/^\d+(\.\d{1,4})?$/, "Неверный формат курса обмена")
    .refine(val => {
      const rate = parseFloat(val);
      return rate >= 0.001 && rate <= 10000;
    }, "Курс обмена должен быть от 0.001 до 10,000")
    .optional(),
  dayOfMonth: z.number()
    .min(1, "День должен быть от 1 до 31")
    .max(31, "День должен быть от 1 до 31")
    .int("День должен быть целым числом")
    .optional(),
  requiresConfirmation: z.boolean().optional().default(false),
  lastConfirmedAmount: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат подтверждённой суммы")
    .optional(),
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

export const insertFuturePurchaseSchema = createInsertSchema(futurePurchases).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  isPurchased: true,
  purchasedAt: true,
}).extend({
  title: z.string().min(1, "Название покупки обязательно").max(100, "Название слишком длинное"),
  description: z.string().optional(),
  amount: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы")
    .refine(val => {
      const num = parseFloat(val);
      return num > 0 && num <= 99999999.99;
    }, "Сумма должна быть от $0.01 до $99,999,999.99"),
  targetDate: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD")
    .nullish(),
});

export const insertPurchaseNotificationSchema = createInsertSchema(purchaseNotifications).omit({
  id: true,
  createdAt: true,
}).extend({
  notificationType: z.enum(["3_days", "1_day", "same_day"], { message: "Выберите тип уведомления" }),
  scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD"),
});

export const insertBudgetLimitSchema = createInsertSchema(budgetLimits).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  currentSpent: true,
  percentageUsed: true,
  lastResetDate: true,
  lastWarningAt: true,
  lastAlertAt: true,
}).extend({
  categoryId: z.number().positive("Выберите категорию"),
  monthlyLimit: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат лимита"),
  period: z.enum(["monthly", "weekly", "daily"], { message: "Выберите период" }).default("monthly"),
  warningThreshold: z.number().min(1, "Минимум 1%").max(100, "Максимум 100%").default(80),
  alertThreshold: z.number().min(1, "Минимум 1%").max(100, "Максимум 100%").default(100),
  enableTelegramNotifications: z.boolean().default(true),
  enableEmailNotifications: z.boolean().default(false),
});

// Wallets & Calibrations Insert Schemas
export const insertWalletSchema = createInsertSchema(wallets).omit({
  id: true,
  userId: true, // Set by server
  partnerId: true, // DEPRECATED: Set by server
  coupleId: true, // Set by server
  createdAt: true,
  updatedAt: true,
  balanceUsd: true, // Calculated automatically
}).extend({
  name: z.string().min(1, "Введите название кошелька").max(100, "Максимум 100 символов"),
  type: z.enum(["card", "crypto", "cash"], { message: "Выберите тип кошелька" }).default("card"),
  currency: z.enum(["USD", "RUB", "IDR"], { message: "Выберите валюту" }).default("USD"),
  balance: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы"),
});

export const insertCalibrationSchema = createInsertSchema(calibrations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  difference: true, // Calculated automatically
  unaccountedTransactionId: true, // Created automatically if needed
}).extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Формат даты: YYYY-MM-DD"),
  actualBalance: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы"),
  expectedBalance: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат суммы"),
  currency: z.enum(["USD", "RUB", "IDR"], { message: "Выберите валюту" }).default("USD"),
  notes: z.string().optional(),
});

// Gamification Insert Schemas
export const insertAchievementSchema = createInsertSchema(achievements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  isUnlocked: true,
  unlockedAt: true,
  currentValue: true,
}).extend({
  type: z.string().min(1, "Тип достижения обязателен").max(50, "Максимум 50 символов"),
  title: z.string().min(1, "Название достижения обязательно").max(100, "Максимум 100 символов"),
  description: z.string().min(1, "Описание достижения обязательно"),
  targetValue: z.number().min(1, "Целевое значение должно быть больше 0"),
  category: z.enum(["transactions", "savings", "budgets", "streaks"], { message: "Выберите категорию" }),
  difficulty: z.enum(["easy", "medium", "hard", "legendary"], { message: "Выберите сложность" }).default("medium"),
  points: z.number().min(1, "Минимум 1 балл").max(1000, "Максимум 1000 баллов").default(10),
});

export const insertChallengeSchema = createInsertSchema(challenges).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  currentValue: true,
  isCompleted: true,
  completedAt: true,
}).extend({
  type: z.string().min(1, "Тип челленджа обязателен").max(50, "Максимум 50 символов"),
  title: z.string().min(1, "Название челленджа обязательно").max(100, "Максимум 100 символов"),
  description: z.string().min(1, "Описание челленджа обязательно"),
  targetValue: z.string().regex(/^\d+(\.\d{1,2})?$/, "Неверный формат целевого значения"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD"),
  status: z.enum(["active", "completed", "failed", "cancelled"], { message: "Выберите статус" }).default("active"),
  rewardPoints: z.number().min(1, "Минимум 1 балл").max(1000, "Максимум 1000 баллов").default(50),
  category: z.string().max(50, "Максимум 50 символов").optional(),
});

export const insertActivityStreakSchema = createInsertSchema(activityStreaks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  type: z.enum(["daily_logging", "weekly_budgeting", "monthly_review"], { message: "Выберите тип стрика" }),
  currentStreak: z.number().min(0, "Стрик не может быть отрицательным").default(0),
  longestStreak: z.number().min(0, "Стрик не может быть отрицательным").default(0),
  totalActiveDays: z.number().min(0, "Дни не могут быть отрицательными").default(0),
});

// Update schemas
export const updateUserSchema = insertUserSchema.partial();
export const updatePartnerSchema = insertPartnerSchema.partial();
export const updateCoupleSchema = insertCoupleSchema.partial();
export const updateGoalSchema = insertGoalSchema.partial();
export const updateGoalItemSchema = insertGoalItemSchema.partial();
export const updateGoalContributionSchema = insertGoalContributionSchema.partial();
export const updateDailyTransactionSchema = insertDailyTransactionSchema.partial();
export const updatePartnerInviteSchema = insertPartnerInviteSchema.partial();
export const updateUserInviteSchema = insertUserInviteSchema.partial();
export const updateUserSettingsSchema = insertUserSettingsSchema.partial();

// Smart Categories update schemas
export const updateCategorySchema = insertCategorySchema.partial();
export const updateCategoryRuleSchema = insertCategoryRuleSchema.partial();
export const updateUserCategoryStatsSchema = insertUserCategoryStatsSchema.partial();

// Planning update schemas
export const updateRecurringTransactionSchema = insertRecurringTransactionSchema.partial();
export const updateBudgetForecastSchema = insertBudgetForecastSchema.partial();
export const updateSavingsPlanSchema = insertSavingsPlanSchema.partial();
export const updateFuturePurchaseSchema = insertFuturePurchaseSchema.partial();
export const updatePurchaseNotificationSchema = insertPurchaseNotificationSchema.partial();
export const updateBudgetLimitSchema = insertBudgetLimitSchema.partial();

// Wallets & Calibrations update schemas
export const updateWalletSchema = insertWalletSchema.partial();
export const updateCalibrationSchema = insertCalibrationSchema.partial();

// Gamification update schemas
export const updateAchievementSchema = insertAchievementSchema.partial().extend({
  currentValue: z.number().optional(),
  isUnlocked: z.boolean().optional(),
  unlockedAt: z.string().nullable().optional(),
});
export const updateChallengeSchema = insertChallengeSchema.partial().extend({
  currentValue: z.string().optional(),
  isCompleted: z.boolean().optional(),
  completedAt: z.string().nullable().optional(),
});
export const updateActivityStreakSchema = insertActivityStreakSchema.partial();

// Analytics Events schemas
export const insertAnalyticsEventSchema = createInsertSchema(analyticsEvents).omit({
  id: true,
  createdAt: true,
});
export const updateAnalyticsEventSchema = insertAnalyticsEventSchema.partial();

// Subscriptions schemas
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const updateSubscriptionSchema = insertSubscriptionSchema.partial();

// Password Reset Tokens schemas
export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).omit({
  id: true,
  createdAt: true,
  usedAt: true,
});
export const updatePasswordResetTokenSchema = insertPasswordResetTokenSchema.partial();

// Merchant Categories schemas
export const insertMerchantCategorySchema = createInsertSchema(merchantCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastUsedAt: true,
});
export const updateMerchantCategorySchema = insertMerchantCategorySchema.partial();

// Gmail Import Log schemas
export const insertGmailImportLogSchema = createInsertSchema(gmailImportLog).omit({
  id: true,
  createdAt: true,
  processedAt: true,
});
export const updateGmailImportLogSchema = insertGmailImportLogSchema.partial();

// Statement Uploads schemas
export const insertStatementUploadSchema = createInsertSchema(statementUploads).omit({
  id: true,
  createdAt: true,
  processedAt: true,
});
export const updateStatementUploadSchema = insertStatementUploadSchema.partial();

// Onboarding schema for API validation
export const updateOnboardingSchema = z.object({
  hasSeenWelcomeTour: z.boolean().optional(),
  hasCreatedFirstPartner: z.boolean().optional(),
  hasSetupTelegram: z.boolean().optional(),
  hasCreatedFirstGoal: z.boolean().optional(),
  completedAt: z.string().datetime().optional(),
});

// ====================== TYPES ======================

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;

// DEPRECATED: Partner types (for backward compatibility)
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

export type GoalContribution = typeof goalContributions.$inferSelect;
export type InsertGoalContribution = z.infer<typeof insertGoalContributionSchema>;
export type UpdateGoalContribution = z.infer<typeof updateGoalContributionSchema>;

export type DailyTransaction = typeof dailyTransactions.$inferSelect;
export type InsertDailyTransaction = z.infer<typeof insertDailyTransactionSchema>;
export type UpdateDailyTransaction = z.infer<typeof updateDailyTransactionSchema>;

// DEPRECATED: PartnerInvite types (for backward compatibility)
export type PartnerInvite = typeof partnerInvites.$inferSelect;
export type InsertPartnerInvite = z.infer<typeof insertPartnerInviteSchema>;
export type UpdatePartnerInvite = z.infer<typeof updatePartnerInviteSchema>;

// NEW: UserInvite types
export type UserInvite = typeof userInvites.$inferSelect;
export type InsertUserInvite = z.infer<typeof insertUserInviteSchema>;
export type UpdateUserInvite = z.infer<typeof updateUserInviteSchema>;

export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = z.infer<typeof insertUserSettingsSchema>;
export type UpdateUserSettings = z.infer<typeof updateUserSettingsSchema>;

// Smart Categories types
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type UpdateCategory = z.infer<typeof updateCategorySchema>;

export type CategoryRule = typeof categoryRules.$inferSelect;
export type InsertCategoryRule = z.infer<typeof insertCategoryRuleSchema>;
export type UpdateCategoryRule = z.infer<typeof updateCategoryRuleSchema>;

export type UserCategoryStats = typeof userCategoryStats.$inferSelect;
export type InsertUserCategoryStats = z.infer<typeof insertUserCategoryStatsSchema>;
export type UpdateUserCategoryStats = z.infer<typeof updateUserCategoryStatsSchema>;

// Planning types
export type RecurringTransaction = typeof recurringTransactions.$inferSelect;
export type InsertRecurringTransaction = z.infer<typeof insertRecurringTransactionSchema>;
export type UpdateRecurringTransaction = z.infer<typeof updateRecurringTransactionSchema>;

export type BudgetForecast = typeof budgetForecasts.$inferSelect;
export type InsertBudgetForecast = z.infer<typeof insertBudgetForecastSchema>;
export type UpdateBudgetForecast = z.infer<typeof updateBudgetForecastSchema>;

export type SavingsPlan = typeof savingsPlans.$inferSelect;
export type InsertSavingsPlan = z.infer<typeof insertSavingsPlanSchema>;
export type UpdateSavingsPlan = z.infer<typeof updateSavingsPlanSchema>;

export type FuturePurchase = typeof futurePurchases.$inferSelect;
export type InsertFuturePurchase = z.infer<typeof insertFuturePurchaseSchema>;
export type UpdateFuturePurchase = z.infer<typeof updateFuturePurchaseSchema>;

export type PurchaseNotification = typeof purchaseNotifications.$inferSelect;
export type InsertPurchaseNotification = z.infer<typeof insertPurchaseNotificationSchema>;
export type UpdatePurchaseNotification = z.infer<typeof updatePurchaseNotificationSchema>;

export type BudgetLimit = typeof budgetLimits.$inferSelect;
export type InsertBudgetLimit = z.infer<typeof insertBudgetLimitSchema>;
export type UpdateBudgetLimit = z.infer<typeof updateBudgetLimitSchema>;

// Wallets & Calibrations types
export type Wallet = typeof wallets.$inferSelect;
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type UpdateWallet = z.infer<typeof updateWalletSchema>;
export type WalletCreatePayload = z.infer<typeof insertWalletSchema> & { userId: number; partnerId?: number; coupleId: number | null }; // UPDATED

export type Calibration = typeof calibrations.$inferSelect;
export type InsertCalibration = z.infer<typeof insertCalibrationSchema>;
export type UpdateCalibration = z.infer<typeof updateCalibrationSchema>;

// Gamification types
export type Achievement = typeof achievements.$inferSelect;
export type InsertAchievement = z.infer<typeof insertAchievementSchema>;
export type UpdateAchievement = z.infer<typeof updateAchievementSchema>;

export type Challenge = typeof challenges.$inferSelect;
export type InsertChallenge = z.infer<typeof insertChallengeSchema>;
export type UpdateChallenge = z.infer<typeof updateChallengeSchema>;

export type ActivityStreak = typeof activityStreaks.$inferSelect;
export type InsertActivityStreak = z.infer<typeof insertActivityStreakSchema>;
export type UpdateActivityStreak = z.infer<typeof updateActivityStreakSchema>;

// Analytics Events types
export type AnalyticsEvent = typeof analyticsEvents.$inferSelect;
export type InsertAnalyticsEvent = z.infer<typeof insertAnalyticsEventSchema>;
export type UpdateAnalyticsEvent = z.infer<typeof updateAnalyticsEventSchema>;

// Subscriptions types
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type UpdateSubscription = z.infer<typeof updateSubscriptionSchema>;

// Password Reset Tokens types
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;
export type UpdatePasswordResetToken = z.infer<typeof updatePasswordResetTokenSchema>;

// Merchant Categories types
export type MerchantCategory = typeof merchantCategories.$inferSelect;
export type InsertMerchantCategory = z.infer<typeof insertMerchantCategorySchema>;
export type UpdateMerchantCategory = z.infer<typeof updateMerchantCategorySchema>;

// Gmail Import Log types
export type GmailImportLog = typeof gmailImportLog.$inferSelect;
export type InsertGmailImportLog = z.infer<typeof insertGmailImportLogSchema>;
export type UpdateGmailImportLog = z.infer<typeof updateGmailImportLogSchema>;

// Statement Uploads types
export type StatementUpload = typeof statementUploads.$inferSelect;
export type InsertStatementUpload = z.infer<typeof insertStatementUploadSchema>;
export type UpdateStatementUpload = z.infer<typeof updateStatementUploadSchema>;

// Extended types with relations
export type GoalWithItems = Goal & {
  items: GoalItem[];
};

// DEPRECATED: PartnerWithInvites (for backward compatibility)
export type PartnerWithInvites = Partner & {
  sentInvites: PartnerInvite[];
};

export type CategoryWithRules = Category & {
  rules: CategoryRule[];
  stats: UserCategoryStats[];
};

export type BudgetLimitWithCategory = BudgetLimit & {
  category: Category;
};

// API Keys insert schemas
export const insertUserApiKeySchema = createInsertSchema(userApiKeys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateUserApiKeySchema = insertUserApiKeySchema.partial();

export const insertServiceApiKeySchema = createInsertSchema(serviceApiKeys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateServiceApiKeySchema = insertServiceApiKeySchema.partial();

// API Keys types
export type UserApiKey = typeof userApiKeys.$inferSelect;
export type InsertUserApiKey = z.infer<typeof insertUserApiKeySchema>;
export type UpdateUserApiKey = z.infer<typeof updateUserApiKeySchema>;

export type ServiceApiKey = typeof serviceApiKeys.$inferSelect;
export type InsertServiceApiKey = z.infer<typeof insertServiceApiKeySchema>;
export type UpdateServiceApiKey = z.infer<typeof updateServiceApiKeySchema>;
