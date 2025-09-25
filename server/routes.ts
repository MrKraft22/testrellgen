import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { insertUserSchema, updateUserSchema, insertPartnerSchema, updatePartnerSchema, insertCoupleSchema, insertGoalSchema, updateGoalSchema, insertGoalItemSchema, updateGoalItemSchema, insertDailyTransactionSchema, updateDailyTransactionSchema, insertPartnerInviteSchema, updatePartnerInviteSchema } from "@shared/schema";

// Middleware для проверки аутентификации
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  
  try {
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    
    // Добавляем пользователя в request для использования в роутах
    (req as any).user = user;
    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    res.status(500).json({ message: "Authentication check failed" });
  }
}

// Middleware для проверки доступа к партнеру
async function requirePartnerAccess(req: Request, res: Response, next: NextFunction) {
  const partnerId = parseInt(req.params.partnerId || req.params.id);
  if (!partnerId) {
    return res.status(400).json({ message: "Partner ID required" });
  }
  
  try {
    const partner = await storage.getPartner(partnerId);
    if (!partner) {
      return res.status(404).json({ message: "Partner not found" });
    }
    
    // Проверяем что партнер принадлежит текущему пользователю
    if (partner.userId !== req.session.userId) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    (req as any).partner = partner;
    next();
  } catch (error) {
    console.error("Partner access middleware error:", error);
    res.status(500).json({ message: "Partner access check failed" });
  }
}

// Middleware для проверки доступа к транзакции
async function requireTransactionAccess(req: Request, res: Response, next: NextFunction) {
  const transactionId = parseInt(req.params.id);
  if (!transactionId) {
    return res.status(400).json({ message: "Transaction ID required" });
  }
  
  try {
    const transaction = await storage.getDailyTransaction(transactionId);
    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }
    
    // Получаем партнера транзакции
    const partner = await storage.getPartner(transaction.partnerId);
    if (!partner) {
      return res.status(404).json({ message: "Partner not found" });
    }
    
    // Проверяем что партнер принадлежит текущему пользователю
    if (partner.userId !== req.session.userId) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    (req as any).transaction = transaction;
    next();
  } catch (error) {
    console.error("Transaction access middleware error:", error);
    res.status(500).json({ message: "Transaction access check failed" });
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, name } = req.body;
      
      // Проверяем существует ли пользователь
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ message: "User already exists" });
      }
      
      // Хэшируем пароль
      const passwordHash = await bcrypt.hash(password, 10);
      
      // Генерируем уникальный токен для Telegram авторизации
      const authToken = crypto.randomBytes(16).toString('hex');
      
      // Создаем пользователя
      const userData = insertUserSchema.parse({
        email,
        passwordHash,
        authToken,
      });
      
      const user = await storage.createUser(userData);
      
      // Создаем партнера для пользователя
      const partnerData = insertPartnerSchema.parse({
        userId: user.id,
        name,
        color: 'blue', // По умолчанию синий, потом можно изменить
      });
      
      const partner = await storage.createPartner(partnerData);
      
      // Устанавливаем сессию
      req.session.userId = user.id;
      req.session.partnerId = partner.id;
      
      res.status(201).json({ 
        user: { id: user.id, email: user.email, authToken: user.authToken },
        partner: { id: partner.id, name: partner.name, color: partner.color }
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(400).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      // Находим пользователя
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Проверяем пароль
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Находим партнера пользователя
      const partner = await storage.getPartnerByUserId(user.id);
      if (!partner) {
        return res.status(404).json({ message: "Partner profile not found" });
      }
      
      // Устанавливаем сессию
      req.session.userId = user.id;
      req.session.partnerId = partner.id;
      
      res.json({ 
        user: { id: user.id, email: user.email, authToken: user.authToken },
        partner: { id: partner.id, name: partner.name, color: partner.color }
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const user = await storage.getUser(req.session.userId);
      const partner = req.session.partnerId ? await storage.getPartner(req.session.partnerId) : null;
      
      if (!user || !partner) {
        return res.status(404).json({ message: "User or partner not found" });
      }
      
      res.json({ 
        user: { id: user.id, email: user.email, authToken: user.authToken },
        partner: { id: partner.id, name: partner.name, color: partner.color }
      });
    } catch (error) {
      console.error("Auth check error:", error);
      res.status(500).json({ message: "Authentication check failed" });
    }
  });

  // Partner routes
  app.get("/api/partners", requireAuth, async (req, res) => {
    try {
      // Получаем только партнера текущего пользователя
      const partner = await storage.getPartnerByUserId(req.session.userId!);
      res.json(partner ? [partner] : []);
    } catch (error) {
      console.error("Error fetching partners:", error);
      res.status(500).json({ message: "Failed to fetch partners" });
    }
  });

  app.get("/api/partners/:id", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      // Партнер уже проверен в middleware
      res.json((req as any).partner);
    } catch (error) {
      console.error("Error fetching partner:", error);
      res.status(500).json({ message: "Failed to fetch partner" });
    }
  });

  app.post("/api/partners", requireAuth, async (req, res) => {
    try {
      // Проверяем что у пользователя еще нет партнера
      const existingPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (existingPartner) {
        return res.status(409).json({ message: "Partner already exists for this user" });
      }

      const validatedData = insertPartnerSchema.parse({
        ...req.body,
        userId: req.session.userId!, // Привязываем к текущему пользователю
      });
      const partner = await storage.createPartner(validatedData);
      res.status(201).json(partner);
    } catch (error) {
      console.error("Error creating partner:", error);
      res.status(400).json({ message: "Invalid partner data" });
    }
  });

  app.put("/api/partners/:id", requireAuth, requirePartnerAccess, async (req, res) => {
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
  app.get("/api/partners/:partnerId/transactions", requireAuth, requirePartnerAccess, async (req, res) => {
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

  app.post("/api/partners/:partnerId/transactions", requireAuth, requirePartnerAccess, async (req, res) => {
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

  app.put("/api/transactions/:id", requireAuth, requireTransactionAccess, async (req, res) => {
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

  app.delete("/api/transactions/:id", requireAuth, requireTransactionAccess, async (req, res) => {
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
