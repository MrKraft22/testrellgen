import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import crypto from "crypto";
import { insertPartnerSchema, updatePartnerSchema, insertGoalSchema, updateGoalSchema, insertGoalItemSchema, updateGoalItemSchema, insertDailyTransactionSchema, updateDailyTransactionSchema, insertPartnerInviteSchema, updatePartnerInviteSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Partner routes
  app.get("/api/partners", async (req, res) => {
    try {
      const partners = await storage.getPartners();
      res.json(partners);
    } catch (error) {
      console.error("Error fetching partners:", error);
      res.status(500).json({ message: "Failed to fetch partners" });
    }
  });

  app.get("/api/partners/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const partner = await storage.getPartner(id);
      if (!partner) {
        return res.status(404).json({ message: "Partner not found" });
      }
      res.json(partner);
    } catch (error) {
      console.error("Error fetching partner:", error);
      res.status(500).json({ message: "Failed to fetch partner" });
    }
  });

  app.post("/api/partners", async (req, res) => {
    try {
      const validatedData = insertPartnerSchema.parse(req.body);
      const partner = await storage.createPartner(validatedData);
      res.status(201).json(partner);
    } catch (error) {
      console.error("Error creating partner:", error);
      res.status(400).json({ message: "Invalid partner data" });
    }
  });

  app.put("/api/partners/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = updatePartnerSchema.parse(req.body);
      const partner = await storage.updatePartner(id, validatedData);
      res.json(partner);
    } catch (error) {
      console.error("Error updating partner:", error);
      res.status(400).json({ message: "Invalid partner data" });
    }
  });

  // Goal routes
  app.get("/api/goals", async (req, res) => {
    try {
      const goals = await storage.getGoals();
      res.json(goals);
    } catch (error) {
      console.error("Error fetching goals:", error);
      res.status(500).json({ message: "Failed to fetch goals" });
    }
  });

  app.get("/api/goals/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const goal = await storage.getGoal(id);
      if (!goal) {
        return res.status(404).json({ message: "Goal not found" });
      }
      res.json(goal);
    } catch (error) {
      console.error("Error fetching goal:", error);
      res.status(500).json({ message: "Failed to fetch goal" });
    }
  });

  app.post("/api/goals", async (req, res) => {
    try {
      const validatedData = insertGoalSchema.parse(req.body);
      const goal = await storage.createGoal(validatedData);
      res.status(201).json(goal);
    } catch (error) {
      console.error("Error creating goal:", error);
      res.status(400).json({ message: "Invalid goal data" });
    }
  });

  app.put("/api/goals/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = updateGoalSchema.parse(req.body);
      const goal = await storage.updateGoal(id, validatedData);
      res.json(goal);
    } catch (error) {
      console.error("Error updating goal:", error);
      res.status(400).json({ message: "Invalid goal data" });
    }
  });

  app.delete("/api/goals/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteGoal(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting goal:", error);
      res.status(500).json({ message: "Failed to delete goal" });
    }
  });

  // Goal item routes
  app.get("/api/goals/:goalId/items", async (req, res) => {
    try {
      const goalId = parseInt(req.params.goalId);
      const items = await storage.getGoalItems(goalId);
      res.json(items);
    } catch (error) {
      console.error("Error fetching goal items:", error);
      res.status(500).json({ message: "Failed to fetch goal items" });
    }
  });

  app.post("/api/goals/:goalId/items", async (req, res) => {
    try {
      const goalId = parseInt(req.params.goalId);
      const validatedData = insertGoalItemSchema.parse({
        ...req.body,
        goalId,
      });
      const item = await storage.createGoalItem(validatedData);
      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating goal item:", error);
      res.status(400).json({ message: "Invalid goal item data" });
    }
  });

  app.put("/api/goal-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = updateGoalItemSchema.parse(req.body);
      const item = await storage.updateGoalItem(id, validatedData);
      res.json(item);
    } catch (error) {
      console.error("Error updating goal item:", error);
      res.status(400).json({ message: "Invalid goal item data" });
    }
  });

  app.delete("/api/goal-items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteGoalItem(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting goal item:", error);
      res.status(500).json({ message: "Failed to delete goal item" });
    }
  });

  // Daily transaction routes
  app.get("/api/partners/:partnerId/transactions", async (req, res) => {
    try {
      const partnerId = parseInt(req.params.partnerId);
      const { startDate, endDate } = req.query;
      const transactions = await storage.getDailyTransactions(
        partnerId,
        startDate as string,
        endDate as string
      );
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching daily transactions:", error);
      res.status(500).json({ message: "Failed to fetch daily transactions" });
    }
  });

  app.post("/api/partners/:partnerId/transactions", async (req, res) => {
    try {
      const partnerId = parseInt(req.params.partnerId);
      const validatedData = insertDailyTransactionSchema.parse({
        ...req.body,
        partnerId,
      });
      const transaction = await storage.createDailyTransaction(validatedData);
      res.status(201).json(transaction);
    } catch (error) {
      console.error("Error creating daily transaction:", error);
      res.status(400).json({ message: "Invalid transaction data" });
    }
  });

  app.put("/api/transactions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = updateDailyTransactionSchema.parse(req.body);
      const transaction = await storage.updateDailyTransaction(id, validatedData);
      res.json(transaction);
    } catch (error) {
      console.error("Error updating daily transaction:", error);
      res.status(400).json({ message: "Invalid transaction data" });
    }
  });

  app.delete("/api/transactions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteDailyTransaction(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting daily transaction:", error);
      res.status(500).json({ message: "Failed to delete daily transaction" });
    }
  });

  // Partner invite routes
  app.post("/api/invites", async (req, res) => {
    try {
      // Генерируем уникальный токен
      const token = crypto.randomBytes(32).toString('hex');
      
      // Устанавливаем срок действия приглашения (7 дней)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      
      const validatedData = insertPartnerInviteSchema.parse({
        ...req.body,
        token,
        expiresAt,
      });
      
      const invite = await storage.createPartnerInvite(validatedData);
      res.status(201).json(invite);
    } catch (error) {
      console.error("Error creating partner invite:", error);
      res.status(400).json({ message: "Invalid invite data" });
    }
  });

  app.get("/api/invites/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const invite = await storage.getPartnerInviteByToken(token);
      
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }
      
      // Проверяем не истек ли срок действия
      if (new Date() > new Date(invite.expiresAt)) {
        return res.status(410).json({ message: "Invite has expired" });
      }
      
      // Проверяем не принято ли уже приглашение
      if (invite.status === 'accepted') {
        return res.status(409).json({ message: "Invite already accepted" });
      }
      
      res.json(invite);
    } catch (error) {
      console.error("Error fetching invite:", error);
      res.status(500).json({ message: "Failed to fetch invite" });
    }
  });

  app.post("/api/invites/:token/accept", async (req, res) => {
    try {
      const token = req.params.token;
      const { name, email } = req.body;
      
      // Проверяем существование приглашения
      const invite = await storage.getPartnerInviteByToken(token);
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }
      
      // Проверяем срок действия
      if (new Date() > new Date(invite.expiresAt)) {
        return res.status(410).json({ message: "Invite has expired" });
      }
      
      // Проверяем что приглашение еще не принято
      if (invite.status === 'accepted') {
        return res.status(409).json({ message: "Invite already accepted" });
      }
      
      // Определяем цвет партнера (обратный от пригласившего)
      const existingPartners = await storage.getPartners();
      const inviterPartner = existingPartners.find(p => p.id === invite.inviterPartnerId);
      const newPartnerColor = inviterPartner?.color === "blue" ? "pink" : "blue";
      
      // Создаем нового партнера
      const partnerData = {
        name: name.trim(),
        color: newPartnerColor,
        activeIncome: "0",
        passiveIncome: "0", 
        investmentReturns: "0",
        basicExpenses: "0",
        personalExpenses: "0",
        investments: "0"
      };
      
      const validatedPartnerData = insertPartnerSchema.parse(partnerData);
      const newPartner = await storage.createPartner(validatedPartnerData);
      
      // Принимаем приглашение
      const acceptedInvite = await storage.acceptPartnerInvite(token, newPartner.id);
      
      res.json(newPartner);
    } catch (error) {
      console.error("Error accepting invite:", error);
      res.status(400).json({ message: "Failed to accept invite" });
    }
  });

  app.get("/api/partners/:partnerId/invites", async (req, res) => {
    try {
      const partnerId = parseInt(req.params.partnerId);
      const invites = await storage.getPartnerInvites(partnerId);
      res.json(invites);
    } catch (error) {
      console.error("Error fetching partner invites:", error);
      res.status(500).json({ message: "Failed to fetch partner invites" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
