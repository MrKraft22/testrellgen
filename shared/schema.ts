import { pgTable, text, serial, integer, boolean, timestamp, decimal, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export const partners = pgTable("partners", {
  id: serial("id").primaryKey(),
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
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  description: text("description").notNull(),
  category: text("category"), // optional category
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

// Relations
export const partnersRelations = relations(partners, ({ many }) => ({
  dailyTransactions: many(dailyTransactions),
  sentInvites: many(partnerInvites, { relationName: "inviter" }),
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

// Insert schemas
export const insertPartnerSchema = createInsertSchema(partners).omit({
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

// Update schemas
export const updatePartnerSchema = insertPartnerSchema.partial();
export const updateGoalSchema = insertGoalSchema.partial();
export const updateGoalItemSchema = insertGoalItemSchema.partial();
export const updateDailyTransactionSchema = insertDailyTransactionSchema.partial();
export const updatePartnerInviteSchema = insertPartnerInviteSchema.partial();

// Types
export type Partner = typeof partners.$inferSelect;
export type InsertPartner = z.infer<typeof insertPartnerSchema>;
export type UpdatePartner = z.infer<typeof updatePartnerSchema>;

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

// Extended types with relations
export type GoalWithItems = Goal & {
  items: GoalItem[];
};

export type PartnerWithInvites = Partner & {
  sentInvites: PartnerInvite[];
};
