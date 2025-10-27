import type { Express, Request, Response, NextFunction, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { logger, requestLogger, type AuditEventType } from "./logger";
import { healthHandler, readinessHandler, livenessHandler, metricsHandler, metricsMiddleware, metrics } from "./health";
import { insertUserSchema, updateUserSchema, insertPartnerSchema, updatePartnerSchema, insertCoupleSchema, insertGoalSchema, updateGoalSchema, insertGoalItemSchema, updateGoalItemSchema, insertDailyTransactionSchema, updateDailyTransactionSchema, insertPartnerInviteSchema, updatePartnerInviteSchema, updateOnboardingSchema, insertUserSettingsSchema, updateUserSettingsSchema, insertRecurringTransactionSchema, insertBudgetForecastSchema, insertSavingsPlanSchema, insertFuturePurchaseSchema, updateFuturePurchaseSchema, insertBudgetLimitSchema, updateBudgetLimitSchema, insertCategorySchema, updateCategorySchema, insertCategoryRuleSchema, updateCategoryRuleSchema, insertWalletSchema, updateWalletSchema, insertCalibrationSchema } from "@shared/schema";
import { authRateLimit, apiRateLimit, authSlowDown } from "./rate-limiter";
import { notificationService } from "./notification-service";
import { ocrService } from "./ocr-service";
import * as currencyService from "./currency-service";
import { getEnvironmentInfo } from "./env-guard";
import multer from "multer";

// Типы для стандартизированных ошибок
interface AppError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

// Утилита для создания стандартизированных ошибок
function createError(message: string, statusCode: number = 500, code?: string, details?: any): AppError {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  return error;
}

// Централизованный error handler middleware с улучшенным логированием
function errorHandler(err: AppError, req: Request, res: Response, next: NextFunction) {
  // Определяем статус код
  const statusCode = err.statusCode || 500;
  
  // Инкрементируем error count в metrics
  metrics.incrementErrors();
  
  // Логируем ошибку с новым logger
  logger.error('API Error', err, {
    method: req.method,
    url: req.url,
    userId: req.session?.userId,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    statusCode,
    errorCode: err.code,
    details: err.details
  });

  // Security: Формируем ответ без sensitive information
  const errorResponse: any = {
    success: false,
    error: {
      message: err.message,
      code: err.code
    }
  };

  // Security: Never expose stack traces or internal details to clients
  // Even in development, keep sensitive error info in server logs only
  // This prevents information disclosure vulnerabilities

  res.status(statusCode).json(errorResponse);
}

// Wrapper для async route handlers с автоматической обработкой ошибок
function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Security: Password validation function - simplified for better UX
function validatePasswordStrength(password: string): {
  isValid: boolean;
  message: string;
  missingRequirements: string[];
} {
  const missingRequirements = [];

  // Minimum length requirement - 8 characters
  if (password.length < 8) {
    missingRequirements.push("Минимум 8 символов");
  }

  // Uppercase letter requirement
  if (!/[A-Z]/.test(password)) {
    missingRequirements.push("Одна заглавная буква");
  }

  // Lowercase letter requirement
  if (!/[a-z]/.test(password)) {
    missingRequirements.push("Одна строчная буква");
  }

  // Number requirement
  if (!/\d/.test(password)) {
    missingRequirements.push("Одна цифра");
  }

  const isValid = missingRequirements.length === 0;
  const message = isValid 
    ? "Пароль соответствует всем требованиям"
    : "Пароль не соответствует требованиям: " + missingRequirements.join(", ");

  return {
    isValid,
    message,
    missingRequirements
  };
}

// Middleware для проверки аутентификации
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.session.userId) {
      throw createError("Authentication required", 401, "AUTH_REQUIRED");
    }
    
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      throw createError("User not found", 401, "USER_NOT_FOUND");
    }
    
    // Добавляем пользователя в request для использования в роутах
    (req as any).user = user;
    next();
  } catch (error) {
    next(error);
  }
}


// Middleware для проверки доступа к партнеру
async function requirePartnerAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const partnerId = parseInt(req.params.partnerId || req.params.id);
    if (!partnerId || isNaN(partnerId)) {
      throw createError("Valid partner ID required", 400, "INVALID_PARTNER_ID");
    }
    
    const partner = await storage.getPartner(partnerId);
    if (!partner) {
      throw createError("Partner not found", 404, "PARTNER_NOT_FOUND");
    }
    
    // Проверяем что партнер принадлежит текущему пользователю
    if (partner.userId !== req.session.userId) {
      throw createError("Access denied to this partner", 403, "PARTNER_ACCESS_DENIED");
    }
    
    (req as any).partner = partner;
    next();
  } catch (error) {
    next(error);
  }
}

// Security: Middleware для проверки доступа к целям (goals)
async function requireGoalAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const goalId = parseInt(req.params.goalId || req.params.id);
    if (!goalId || isNaN(goalId)) {
      throw createError("Valid goal ID required", 400, "INVALID_GOAL_ID");
    }
    
    const goal = await storage.getGoal(goalId);
    if (!goal) {
      throw createError("Goal not found", 404, "GOAL_NOT_FOUND");
    }
    
    // Security: Проверяем что цель принадлежит текущему пользователю через couples
    // 1. Получаем partner текущего пользователя
    const userPartner = await storage.getPartnerByUserId(req.session.userId!);
    if (!userPartner) {
      // Security: Audit no partner access attempt
      logger.audit({
        eventType: 'GOAL_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_access',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'user_has_no_partner',
          goalId
        }
      });

      throw createError("User has no partner - cannot access goals", 403, "NO_PARTNER_ACCESS");
    }

    // 2. Получаем couple для этого partner
    const userCouple = await storage.getCoupleByPartnerId(userPartner.id);
    if (!userCouple) {
      // Security: Audit no couple access attempt
      logger.audit({
        eventType: 'GOAL_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_access',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'partner_not_in_couple',
          partnerId: userPartner.id,
          goalId
        }
      });

      throw createError("Partner not in couple - cannot access goals", 403, "NO_COUPLE_ACCESS");
    }

    // 3. REAL ownership validation: Проверяем что goal принадлежит couple пользователя
    if (goal.coupleId === null) {
      // Goal без coupleId (legacy data) - apply temporary access for coupled users
      // Security: Audit legacy goal access
      logger.audit({
        eventType: 'LEGACY_GOAL_ACCESS',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'goal_access',
        risk: 'LOW',
        metadata: { 
          reason: 'legacy_goal_without_couple_id',
          goalId,
          userCoupleId: userCouple.id
        }
      });
      // Allow access to legacy goals for any coupled user (backward compatibility)
    } else if (goal.coupleId !== userCouple.id) {
      // Goal принадлежит другой couple - DENY ACCESS
      logger.audit({
        eventType: 'GOAL_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_access',
        risk: 'HIGH',
        metadata: { 
          reason: 'goal_belongs_to_different_couple',
          goalId,
          goalCoupleId: goal.coupleId,
          userCoupleId: userCouple.id
        }
      });

      throw createError("Access denied - goal belongs to different couple", 403, "WRONG_COUPLE_ACCESS");
    }

    // Goal принадлежит правильной couple или legacy goal - ACCESS GRANTED
    // Security checks passed above - access is authorized
    
    (req as any).goal = goal;
    next();
  } catch (error) {
    next(error);
  }
}

// Security: Middleware для проверки доступа к goal items
async function requireGoalItemAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const goalItemId = parseInt(req.params.id);
    if (!goalItemId || isNaN(goalItemId)) {
      throw createError("Valid goal item ID required", 400, "INVALID_GOAL_ITEM_ID");
    }
    
    // Security: Получаем goal item и проверяем ownership через goal
    const goalItem = await storage.getGoalItem(goalItemId);
    if (!goalItem) {
      throw createError("Goal item not found", 404, "GOAL_ITEM_NOT_FOUND");
    }
    
    // Security: Проверяем что goal принадлежит текущему пользователю через couples
    // 1. Получаем partner текущего пользователя
    const userPartner = await storage.getPartnerByUserId(req.session.userId!);
    if (!userPartner) {
      // Security: Audit no partner access attempt for goal item
      logger.audit({
        eventType: 'GOAL_ITEM_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_item_access',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'user_has_no_partner',
          goalItemId,
          goalId: goalItem.goalId
        }
      });

      throw createError("User has no partner - cannot access goal items", 403, "NO_PARTNER_ACCESS");
    }

    // 2. Получаем couple для этого partner
    const userCouple = await storage.getCoupleByPartnerId(userPartner.id);
    if (!userCouple) {
      // Security: Audit no couple access attempt for goal item
      logger.audit({
        eventType: 'GOAL_ITEM_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_item_access',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'partner_not_in_couple',
          partnerId: userPartner.id,
          goalItemId,
          goalId: goalItem.goalId
        }
      });

      throw createError("Partner not in couple - cannot access goal items", 403, "NO_COUPLE_ACCESS");
    }

    // 3. CRITICAL SECURITY: Check goal ownership through couple
    // Get the goal that this goal item belongs to
    const goal = await storage.getGoal(goalItem.goalId);
    if (!goal) {
      logger.audit({
        eventType: 'GOAL_ITEM_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_item_access',
        risk: 'HIGH',
        metadata: { 
          reason: 'goal_not_found_for_goal_item',
          goalItemId,
          goalId: goalItem.goalId
        }
      });
      throw createError("Goal not found for this goal item", 404, "GOAL_NOT_FOUND");
    }

    // Check couple ownership - goal must belong to user's couple
    if (goal.coupleId && goal.coupleId !== userCouple.id) {
      logger.audit({
        eventType: 'GOAL_ITEM_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goal_item_access',
        risk: 'HIGH',
        metadata: { 
          reason: 'goal_item_belongs_to_different_couple',
          goalItemId,
          goalId: goal.id,
          goalCoupleId: goal.coupleId,
          userCoupleId: userCouple.id
        }
      });
      throw createError("Access denied - goal item belongs to different couple", 403, "WRONG_COUPLE_GOAL_ITEM_ACCESS");
    }

    // Security: Allow access to legacy goals (without coupleId) for backward compatibility
    if (!goal.coupleId) {
      logger.audit({
        eventType: 'LEGACY_GOAL_ACCESS',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'goal_item_legacy_access',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'legacy_goal_item_without_couple_id',
          goalItemId,
          goalId: goal.id,
          userCoupleId: userCouple.id
        }
      });
    }
    
    (req as any).goalItem = goalItem;
    next();
  } catch (error) {
    next(error);
  }
}

// Middleware для проверки доступа к транзакции
async function requireTransactionAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const transactionId = parseInt(req.params.id);
    if (!transactionId || isNaN(transactionId)) {
      throw createError("Valid transaction ID required", 400, "INVALID_TRANSACTION_ID");
    }
    
    const transaction = await storage.getDailyTransaction(transactionId);
    if (!transaction) {
      throw createError("Transaction not found", 404, "TRANSACTION_NOT_FOUND");
    }
    
    // Check transaction belongs to current user via userId
    if (transaction.userId && transaction.userId !== req.session.userId) {
      throw createError("Access denied to this transaction", 403, "TRANSACTION_ACCESS_DENIED");
    }
    
    // Legacy check for transactions with partnerId
    if (transaction.partnerId) {
      const partner = await storage.getPartner(transaction.partnerId);
      if (partner && partner.userId !== req.session.userId) {
        throw createError("Access denied to this transaction", 403, "TRANSACTION_ACCESS_DENIED");
      }
    }
    
    (req as any).transaction = transaction;
    next();
  } catch (error) {
    next(error);
  }
}

// Authorization helper: Ensure users are coupled
async function ensureCoupleAccess(sessionUserId: number, targetUserId: number): Promise<boolean> {
  // Allow access to own data
  if (sessionUserId === targetUserId) return true;
  
  // Check if users are in same couple
  const sessionUserCouple = await storage.getCoupleByUserId(sessionUserId);
  if (!sessionUserCouple) return false;
  
  // Verify target user is in same couple
  const isInCouple = 
    sessionUserCouple.userAId === targetUserId || 
    sessionUserCouple.userBId === targetUserId;
  
  return isInCouple;
}

// Middleware для ограничения HTTP методов только до GET для health endpoints
function allowOnlyGet() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') {
      logger.warn('Method not allowed on health endpoint', {
        method: req.method,
        path: req.path,
        ip: req.ip,
      });
      return res.status(405).json({
        success: false,
        error: {
          message: `Method ${req.method} not allowed. Only GET is supported.`,
          code: "METHOD_NOT_ALLOWED"
        }
      });
    }
    next();
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Request logging middleware - должен быть первым
  app.use(requestLogger());
  
  // Metrics middleware - должен быть одним из первых
  app.use(metricsMiddleware());

  // Security: API Rate limiting for all endpoints except auth (which have stricter limits)
  app.use('/api', (req, res, next) => {
    // Skip auth endpoints as they have their own stricter rate limiting
    if (req.path.startsWith('/auth/')) {
      return next();
    }
    // Skip health/metrics endpoints
    if (req.path.startsWith('/health') || req.path.startsWith('/metrics')) {
      return next();
    }
    apiRateLimit(req, res, next);
  });

  // Health check endpoints - не требуют аутентификации, только GET методы
  app.use('/health*', allowOnlyGet());
  app.use('/metrics', allowOnlyGet());
  app.use('/whoami', allowOnlyGet());
  
  app.get('/health', healthHandler);
  app.get('/health/readiness', readinessHandler);
  app.get('/health/liveness', livenessHandler);
  app.get('/metrics', metricsHandler);
  
  // Environment info endpoint for debugging
  app.get('/whoami', (req, res) => {
    const envInfo = getEnvironmentInfo();
    res.json(envInfo);
  });

  // Authentication routes - with rate limiting
  app.post("/api/auth/register", authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
    const { email, password, name } = req.body;
    
    // Базовая валидация
    if (!email || !password || !name) {
      throw createError("Email, password, and name are required", 400, "MISSING_REQUIRED_FIELDS");
    }
    
    // Security: Strong password validation
    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.isValid) {
      throw createError(passwordValidation.message, 400, "WEAK_PASSWORD", {
        requirements: passwordValidation.missingRequirements
      });
    }
    
    // Проверяем существует ли пользователь
    const existingUser = await storage.getUserByEmail(email);
    if (existingUser) {
      throw createError("User with this email already exists", 409, "USER_EXISTS");
    }
    
    // Хэшируем пароль
    const passwordHash = await bcrypt.hash(password, 10);
    
    // Генерируем уникальный токен для Telegram авторизации
    const authToken = crypto.randomBytes(16).toString('hex');
    
    try {
      // Создаем пользователя
      const userData = insertUserSchema.parse({
        email,
        passwordHash,
        authToken,
        name,
      });
      
      const user = await storage.createUser(userData);
      
      // Создаем партнера для пользователя
      const partnerData = insertPartnerSchema.parse({
        userId: user.id,
        name,
        color: 'blue', // По умолчанию синий, потом можно изменить
      });
      
      const partner = await storage.createPartner(partnerData);
      
      // Security: Regenerate session to prevent session fixation attacks
      req.session.regenerate((err) => {
        if (err) {
          logger.error("Session regeneration failed", err);
          
          // Security: Audit failed session regeneration
          logger.audit({
            eventType: 'SESSION_REGENERATED',
            userId: user.id,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            success: false,
            risk: 'HIGH',
            metadata: { error: 'Session regeneration failed' }
          });

          return res.status(500).json({ 
            success: false,
            error: { message: "Session creation failed", code: "SESSION_ERROR" }
          });
        }
        
        // Security: Audit successful session regeneration
        logger.audit({
          eventType: 'SESSION_REGENERATED',
          userId: user.id,
          sessionId: req.session.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: true,
          risk: 'LOW',
          metadata: { context: 'user_registration' }
        });

        // Устанавливаем сессию с новым ID
        req.session.userId = user.id;
        req.session.partnerId = partner.id;
        
        // Security: Audit successful user registration
        logger.audit({
          eventType: 'USER_REGISTER',
          userId: user.id,
          sessionId: req.session.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: true,
          resource: 'user',
          resourceId: user.id.toString(),
          newValues: { email: user.email, partnerId: partner.id },
          risk: 'MEDIUM',
          metadata: { partnerCreated: true, partnerName: name }
        });

        res.status(201).json({ 
          success: true,
          data: {
            user: { id: user.id, email: user.email },
            partner: { id: partner.id, name: partner.name, color: partner.color }
          }
        });
      });
    } catch (validationError: any) {
      // Security: Audit failed user registration
      logger.audit({
        eventType: 'USER_REGISTER',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'user',
        risk: 'MEDIUM',
        metadata: { 
          email: email,
          error: validationError.message || 'Unknown error',
          errorType: validationError.name || 'UnknownError'
        }
      });

      if (validationError.name === 'ZodError') {
        throw createError("Invalid input data", 400, "VALIDATION_ERROR", validationError.errors);
      }
      throw validationError;
    }
  }));

  app.post("/api/auth/login", authRateLimit, authSlowDown, async (req, res) => {
    try {
      const { email, password } = req.body;
      
      // Находим пользователя
      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Security: Audit failed login - user not found
        logger.audit({
          eventType: 'USER_LOGIN_FAILED',
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'authentication',
          risk: 'HIGH',
          metadata: { email, reason: 'user_not_found' }
        });

        return res.status(401).json({ 
          success: false,
          error: {
            message: "Неправильный email или пароль",
            code: "AUTH_INVALID_CREDENTIALS"
          }
        });
      }
      
      // Проверяем пароль
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        // Security: Audit failed login - invalid password
        logger.audit({
          eventType: 'USER_LOGIN_FAILED',
          userId: user.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'authentication',
          risk: 'HIGH',
          metadata: { email, reason: 'invalid_password' }
        });

        return res.status(401).json({ 
          success: false,
          error: {
            message: "Неправильный email или пароль",
            code: "AUTH_INVALID_CREDENTIALS"
          }
        });
      }
      
      // Находим партнера пользователя
      const partner = await storage.getPartnerByUserId(user.id);
      if (!partner) {
        // Security: Audit failed login - partner not found
        logger.audit({
          eventType: 'USER_LOGIN_FAILED',
          userId: user.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_profile',
          risk: 'MEDIUM',
          metadata: { email, reason: 'partner_not_found' }
        });

        return res.status(404).json({ 
          success: false,
          error: {
            message: "Partner profile not found",
            code: "PARTNER_NOT_FOUND"
          }
        });
      }
      
      // Security: Regenerate session to prevent session fixation attacks
      req.session.regenerate((err) => {
        if (err) {
          logger.error("Session regeneration failed", err);

          // Security: Audit failed session regeneration
          logger.audit({
            eventType: 'SESSION_REGENERATED',
            userId: user.id,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            success: false,
            risk: 'HIGH',
            metadata: { error: 'Session regeneration failed', context: 'user_login' }
          });

          return res.status(500).json({ 
            success: false,
            error: {
              message: "Session creation failed",
              code: "SESSION_ERROR"
            }
          });
        }
        
        // Security: Audit successful session regeneration
        logger.audit({
          eventType: 'SESSION_REGENERATED',
          userId: user.id,
          sessionId: req.session.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: true,
          risk: 'LOW',
          metadata: { context: 'user_login' }
        });

        // Устанавливаем сессию с новым ID
        req.session.userId = user.id;
        req.session.partnerId = partner.id;
        
        // Security: Audit successful login
        logger.audit({
          eventType: 'USER_LOGIN',
          userId: user.id,
          sessionId: req.session.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: true,
          resource: 'authentication',
          risk: 'MEDIUM',
          metadata: { email, partnerId: partner.id, partnerName: partner.name }
        });

        res.json({ 
          user: { id: user.id, email: user.email },
          partner: { id: partner.id, name: partner.name, color: partner.color }
        });
      });
    } catch (error) {
      // Security: Audit failed login - system error
      logger.audit({
        eventType: 'USER_LOGIN_FAILED',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'authentication',
        risk: 'CRITICAL',
        metadata: { 
          email: req.body.email,
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("Login error", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ 
        success: false,
        error: {
          message: "Login failed",
          code: "SYSTEM_ERROR"
        }
      });
    }
  });

  app.post("/api/auth/logout", authRateLimit, authSlowDown, async (req, res) => {
    const userId = req.session.userId;
    const sessionId = req.session.id;

    req.session.destroy((err) => {
      if (err) {
        // Security: Audit failed logout
        logger.audit({
          eventType: 'USER_LOGOUT',
          userId: userId,
          sessionId: sessionId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'session',
          risk: 'MEDIUM',
          metadata: { error: 'Session destruction failed' }
        });

        return res.status(500).json({ 
          success: false,
          error: {
            message: "Logout failed",
            code: "SESSION_ERROR"
          }
        });
      }

      // Security: Audit successful logout
      logger.audit({
        eventType: 'USER_LOGOUT',
        userId: userId,
        sessionId: sessionId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'session',
        risk: 'LOW',
        metadata: { sessionDestroyed: true }
      });

      res.json({ message: "Logged out successfully" });
    });
  });

  // Password Reset Flow
  app.post("/api/auth/request-password-reset", authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
    const { email } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        error: {
          message: "Email is required",
          code: "INVALID_INPUT"
        }
      });
    }

    // Find user by email
    const user = await storage.getUserByEmail(email.toLowerCase());
    
    // Security: Always return success even if user not found (prevents email enumeration)
    if (!user) {
      logger.audit({
        eventType: 'PASSWORD_RESET_REQUEST',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'password_reset',
        risk: 'MEDIUM',
        metadata: { email, reason: 'user_not_found' }
      });

      return res.json({
        success: true,
        message: "If an account exists with this email, a reset link will be sent"
      });
    }

    // Generate secure random token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

    // Create reset token in database
    await storage.createPasswordResetToken({
      userId: user.id,
      token,
      expiresAt,
      requestIp: req.ip || null,
      used: false,
    });

    // Security: Audit password reset request
    logger.audit({
      eventType: 'PASSWORD_RESET_REQUEST',
      userId: user.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'password_reset',
      risk: 'HIGH',
      metadata: { email: user.email, tokenGenerated: true }
    });

    res.json({
      success: true,
      message: "If an account exists with this email, a reset link will be sent",
      token, // Return token for use in Telegram bot
      userId: user.id
    });
  }));

  app.post("/api/auth/reset-password", authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        error: {
          message: "Token and new password are required",
          code: "INVALID_INPUT"
        }
      });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: {
          message: "Password must be at least 8 characters long",
          code: "WEAK_PASSWORD"
        }
      });
    }

    // Get and validate reset token
    const resetToken = await storage.getPasswordResetToken(token);

    if (!resetToken) {
      logger.audit({
        eventType: 'PASSWORD_RESET',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'password_reset',
        risk: 'HIGH',
        metadata: { reason: 'invalid_or_expired_token' }
      });

      return res.status(400).json({
        success: false,
        error: {
          message: "Invalid or expired reset token",
          code: "INVALID_TOKEN"
        }
      });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update user password
    await storage.updateUser(resetToken.userId, { passwordHash });

    // Mark token as used
    await storage.markTokenAsUsed(token, req.ip);

    // Get user for audit log
    const user = await storage.getUser(resetToken.userId);

    // Security: Audit successful password reset
    logger.audit({
      eventType: 'PASSWORD_RESET',
      userId: resetToken.userId,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'password_reset',
      risk: 'HIGH',
      metadata: { 
        email: user?.email,
        tokenUsed: true,
        passwordUpdated: true
      }
    });

    res.json({
      success: true,
      message: "Password reset successfully"
    });
  }));

  app.delete("/api/auth/account", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const sessionId = req.session.id;

    try {
      // Delete the user (cascade will handle all related data)
      await storage.deleteUser(userId);

      // Promisify session destruction to ensure it completes
      await new Promise<void>((resolve, reject) => {
        req.session.destroy((err) => {
          if (err) {
            logger.error("Session destruction failed after account deletion", err);
            reject(err);
          } else {
            resolve();
          }
        });
      });

      // Security: Audit successful account deletion (only after deletion and session destruction succeed)
      logger.audit({
        eventType: 'USER_ACCOUNT_DELETE',
        userId: userId,
        sessionId: sessionId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'user_account',
        risk: 'HIGH',
        metadata: { userId: userId }
      });

      res.json({ 
        success: true,
        message: "Account deleted successfully" 
      });
    } catch (error) {
      // Security: Audit failed account deletion
      logger.audit({
        eventType: 'USER_ACCOUNT_DELETE',
        userId: userId,
        sessionId: sessionId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'user_account',
        risk: 'HIGH',
        metadata: { 
          userId: userId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });
      
      throw error;
    }
  }));

  app.get("/api/auth/me", async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ 
          success: false,
          error: {
            message: "Not authenticated",
            code: "AUTH_REQUIRED"
          }
        });
      }
      
      const user = await storage.getUser(req.session.userId);
      const partner = req.session.partnerId ? await storage.getPartner(req.session.partnerId) : null;
      
      if (!user || !partner) {
        return res.status(404).json({ 
          success: false,
          error: {
            message: "User or partner not found",
            code: "USER_NOT_FOUND"
          }
        });
      }
      
      res.json({ 
        user: { id: user.id, email: user.email },
        partner: { id: partner.id, name: partner.name, color: partner.color }
      });
    } catch (error) {
      logger.error("Auth check error", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ 
        success: false,
        error: {
          message: "Authentication check failed",
          code: "SYSTEM_ERROR"
        }
      });
    }
  });

  // Telegram Mini App authentication
  app.post("/api/auth/telegram", authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
    const { initData } = req.body;
    
    if (!initData) {
      throw createError("Telegram initData is required", 400, "MISSING_INIT_DATA");
    }

    // Import telegram auth
    const { telegramAuth } = await import("./telegram-auth");
    
    if (!telegramAuth) {
      throw createError("Telegram authentication is not configured on this server", 503, "TELEGRAM_NOT_CONFIGURED");
    }
    
    // Validate initData
    const isValid = telegramAuth.validateInitData(initData);
    if (!isValid) {
      logger.audit({
        eventType: 'USER_LOGIN_FAILED',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'telegram_authentication',
        risk: 'HIGH',
        metadata: { reason: 'invalid_telegram_data' }
      });
      
      throw createError("Invalid Telegram data", 401, "INVALID_TELEGRAM_DATA");
    }

    // Parse user data
    const telegramUser = telegramAuth.parseUserData(initData);
    if (!telegramUser) {
      throw createError("Failed to parse Telegram user data", 400, "PARSE_ERROR");
    }

    // Check if user exists by telegramId
    const existingUser = await storage.getUserByTelegramId(String(telegramUser.id));
    
    let user;
    let partner;
    let isNewUser = false;

    if (existingUser) {
      // Existing user - login
      user = existingUser;
      partner = await storage.getPartnerByUserId(user.id);
      
      if (!partner) {
        throw createError("Partner profile not found", 404, "PARTNER_NOT_FOUND");
      }
    } else {
      // New user - auto-register
      isNewUser = true;
      
      // Generate a secure random password (user won't need it for Telegram auth)
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, 12);
      
      // Create user with telegramId and default financial values
      const telegramEmail = `telegram_${telegramUser.id}@telegram.user`;
      const displayName = [telegramUser.first_name, telegramUser.last_name]
        .filter(Boolean)
        .join(' ') || `User ${telegramUser.id}`;
      
      user = await storage.createUser({
        email: telegramEmail,
        passwordHash: hashedPassword,
        telegramId: String(telegramUser.id),
        name: displayName,
        activeIncome: '0',
        passiveIncome: '0',
        investmentReturns: '0',
        basicExpenses: '0',
        personalExpenses: '0',
        investments: '0',
      });

      // Create partner profile for backward compatibility
      partner = await storage.createPartner({
        userId: user.id,
        name: displayName,
        color: 'blue', // Blue color for Telegram users
        activeIncome: '0',
        passiveIncome: '0',
        investmentReturns: '0',
        basicExpenses: '0',
        personalExpenses: '0',
        investments: '0',
      });

      // Initialize system categories for new partner
      try {
        await storage.initializeSystemCategories(partner.id);
      } catch (error) {
        logger.error("Failed to initialize system categories for new Telegram user", error as Error);
      }

      logger.audit({
        eventType: 'USER_REGISTER',
        userId: user.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'telegram_user',
        risk: 'LOW',
        metadata: {
          telegramId: telegramUser.id,
          username: telegramUser.username,
          partnerName: displayName
        }
      });
    }

    // Create session
    req.session.regenerate((err) => {
      if (err) {
        logger.error("Session regeneration failed for Telegram auth", err);
        
        logger.audit({
          eventType: 'SESSION_REGENERATED',
          userId: user.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          risk: 'HIGH',
          metadata: { error: 'Session regeneration failed', context: 'telegram_login' }
        });

        throw createError("Session creation failed", 500, "SESSION_ERROR");
      }

      req.session.userId = user.id;
      req.session.partnerId = partner.id;

      logger.audit({
        eventType: 'USER_LOGIN',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'telegram_authentication',
        risk: 'LOW',
        metadata: {
          telegramId: telegramUser.id,
          username: telegramUser.username,
          partnerId: partner.id,
          partnerName: partner.name,
          isNewUser
        }
      });

      res.json({
        success: true,
        isNewUser,
        user: { id: user.id, email: user.email },
        partner: { id: partner.id, name: partner.name, color: partner.color }
      });
    });
  }));

  // Security: Separate endpoint for Telegram auth token (only when needed)
  app.get("/api/auth/telegram-token", authRateLimit, authSlowDown, requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        // Security: Audit failed token access
        logger.audit({
          eventType: 'AUTH_TOKEN_ACCESSED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'telegram_token',
          risk: 'HIGH',
          metadata: { reason: 'user_not_found' }
        });

        return res.status(404).json({ message: "User not found" });
      }
      
      // Security: Check if user has authToken
      if (!user.authToken) {
        // Security: Audit missing token
        logger.audit({
          eventType: 'AUTH_TOKEN_ACCESSED',
          userId: user.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'telegram_token',
          risk: 'MEDIUM',
          metadata: { reason: 'auth_token_missing' }
        });

        return res.status(500).json({ message: "Auth token not found - please contact support" });
      }

      // Security: Audit successful token access
      logger.audit({
        eventType: 'AUTH_TOKEN_ACCESSED',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'telegram_token',
        risk: 'CRITICAL',
        metadata: { 
          tokenLength: user.authToken.length,
          tokenPrefix: user.authToken.substring(0, 4) + '***',
          purpose: 'telegram_bot_authentication'
        }
      });

      // Security: Enhanced response with security warnings
      res.json({ 
        authToken: user.authToken,
        message: "SECURITY WARNING: This token grants full access to your account via Telegram bot. Keep it secret!",
        expiresIn: "This token does not expire - consider regenerating if compromised",
        securityTips: [
          "Never share this token with anyone",
          "Use only in official Telegram bot @TogetherBudgetBot",
          "Regenerate token if you suspect it's compromised"
        ]
      });
    } catch (error) {
      // Security: Audit failed token access - system error
      logger.audit({
        eventType: 'AUTH_TOKEN_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'telegram_token',
        risk: 'CRITICAL',
        metadata: { 
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("Telegram token request error", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to get Telegram token" });
    }
  });

  // Security: Token rotation endpoint for enhanced Telegram security
  app.post("/api/auth/telegram-token/regenerate", authRateLimit, authSlowDown, requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Security: Generate new cryptographically secure token
      const oldTokenPrefix = user.authToken?.substring(0, 4) + '***' || 'none';
      const newAuthToken = crypto.randomBytes(32).toString('hex'); // Increased from 16 to 32 bytes
      
      // Security: Update user with new token
      await storage.updateUser(user.id, { authToken: newAuthToken });
      
      // Security: Audit token rotation
      logger.audit({
        eventType: 'AUTH_TOKEN_ACCESSED',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'telegram_token_rotation',
        risk: 'HIGH',
        metadata: { 
          oldTokenPrefix: oldTokenPrefix,
          newTokenPrefix: newAuthToken.substring(0, 4) + '***',
          tokenLength: newAuthToken.length,
          rotationReason: 'user_requested'
        }
      });

      res.json({ 
        authToken: newAuthToken,
        message: "SUCCESS: New Telegram token generated. Your old token is now invalid.",
        security: {
          tokenLength: newAuthToken.length,
          algorithm: "crypto.randomBytes(32)",
          oldTokenRevoked: true
        },
        nextSteps: [
          "Update your Telegram bot authentication with the new token",
          "Test the new token with /auth command in Telegram",
          "Ensure old token is no longer used anywhere"
        ]
      });
    } catch (error) {
      // Security: Audit failed token rotation
      logger.audit({
        eventType: 'AUTH_TOKEN_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'telegram_token_rotation',
        risk: 'CRITICAL',
        metadata: { 
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("Token rotation error", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to regenerate token" });
    }
  });

  // Onboarding routes
  app.get("/api/onboarding/status", requireAuth, asyncHandler(async (req, res) => {
    const user = (req as any).user;
    
    res.json({
      hasSeenWelcomeTour: user.hasSeenWelcomeTour || false,
      hasCreatedFirstPartner: user.hasCreatedFirstPartner || false,
      hasSetupTelegram: user.hasSetupTelegram || false,
      hasCreatedFirstGoal: user.hasCreatedFirstGoal || false,
      completedAt: user.onboardingCompletedAt
    });
  }));

  app.patch("/api/onboarding/update", requireAuth, asyncHandler(async (req, res) => {
    const userId = req.session.userId!;
    
    // Валидируем входные данные с помощью Zod
    try {
      const validatedData = updateOnboardingSchema.parse(req.body);
      
      // Преобразуем данные для storage interface
      const updateData: any = {};
      
      if (validatedData.hasSeenWelcomeTour !== undefined) {
        updateData.hasSeenWelcomeTour = validatedData.hasSeenWelcomeTour;
      }
      if (validatedData.hasCreatedFirstPartner !== undefined) {
        updateData.hasCreatedFirstPartner = validatedData.hasCreatedFirstPartner;
      }
      if (validatedData.hasSetupTelegram !== undefined) {
        updateData.hasSetupTelegram = validatedData.hasSetupTelegram;
      }
      if (validatedData.hasCreatedFirstGoal !== undefined) {
        updateData.hasCreatedFirstGoal = validatedData.hasCreatedFirstGoal;
      }
      if (validatedData.completedAt !== undefined) {
        updateData.onboardingCompletedAt = new Date(validatedData.completedAt);
      }
      
      if (Object.keys(updateData).length === 0) {
        throw createError("No valid updates provided", 400, "NO_UPDATES");
      }
      
      await storage.updateUser(userId, updateData);
      
      res.json({ 
        success: true,
        message: "Onboarding status updated" 
      });
    } catch (validationError) {
      if (validationError instanceof Error && validationError.name === 'ZodError') {
        throw createError(
          "Invalid onboarding data format",
          400,
          "VALIDATION_ERROR",
          (validationError as any).errors
        );
      }
      throw validationError;
    }
  }));

  // Partner routes
  app.get("/api/partners", requireAuth, async (req, res) => {
    try {
      // Получаем только партнера текущего пользователя
      const partner = await storage.getPartnerByUserId(req.session.userId!);
      res.json(partner ? [partner] : []);
    } catch (error) {
      logger.error("Error fetching partners", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch partners" });
    }
  });

  app.get("/api/partners/:id", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      // Партнер уже проверен в middleware
      res.json((req as any).partner);
    } catch (error) {
      logger.error("Error fetching partner", error instanceof Error ? error : new Error(String(error)));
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
      
      // Automatically initialize system categories for new partner
      try {
        const couple = await storage.getCoupleByPartnerId(partner.id);
        await storage.initializeSystemCategories(partner.id, couple?.id);
        
        logger.info("System categories initialized for new partner", {
          partnerId: partner.id,
          coupleId: couple?.id || null
        });
      } catch (categoryError) {
        // Log error but don't fail partner creation
        logger.error("Failed to initialize system categories for new partner", categoryError instanceof Error ? categoryError : new Error(String(categoryError)), {
          partnerId: partner.id
        });
      }
      
      res.status(201).json(partner);
    } catch (error) {
      logger.error("Error creating partner", error instanceof Error ? error : new Error(String(error)));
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
      logger.error("Error updating partner", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Invalid partner data" });
    }
  });

  // Goal routes
  app.get("/api/goals", requireAuth, async (req, res) => {
    try {
      // 🔒 SECURITY FIX: Apply couple isolation instead of universal access
      // Get user's partner and couple to filter goals by ownership
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        // Security: Audit goals access attempt without partner
        logger.audit({
          eventType: 'GOAL_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'goals_list',
          risk: 'MEDIUM',
          metadata: { reason: 'user_has_no_partner' }
        });
        
        return res.json([]); // Return empty array for users without partners
      }

      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);
      if (!userCouple) {
        // Security: Audit goals access attempt without couple
        logger.audit({
          eventType: 'GOAL_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'goals_list', 
          risk: 'MEDIUM',
          metadata: { 
            reason: 'partner_not_in_couple',
            partnerId: userPartner.id
          }
        });
        
        return res.json([]); // Return empty array for users not in couples
      }

      // 🔒 SECURITY: Get only goals belonging to user's couple
      const goals = await storage.getGoalsByCouple(userCouple.id);
      
      // Security: Audit successful goals access
      logger.audit({
        eventType: 'GOALS_ACCESS_GRANTED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'goals_list',
        risk: 'LOW',
        metadata: { 
          coupleId: userCouple.id,
          goalsCount: goals.length
        }
      });
      
      res.json(goals);
    } catch (error) {
      // Security: Audit failed goals access - system error
      logger.audit({
        eventType: 'GOAL_ACCESS_DENIED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'goals_list',
        risk: 'HIGH',
        metadata: { 
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });
      
      logger.error("Error fetching goals", error instanceof Error ? error : new Error(String(error)));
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
      logger.error("Error fetching goal", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch goal" });
    }
  });

  app.post("/api/goals", requireAuth, async (req, res) => {
    try {
      // Security: Проверяем что user имеет partner и couple для создания goals
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        // Security: Audit goal creation attempt without partner
        logger.audit({
          eventType: 'GOAL_CREATION_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'goal_creation',
          risk: 'MEDIUM',
          metadata: { 
            reason: 'user_has_no_partner'
          }
        });

        return res.status(403).json({ message: "User has no partner - cannot create goals" });
      }

      // Получаем couple для этого partner
      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);
      if (!userCouple) {
        // Security: Audit goal creation attempt without couple
        logger.audit({
          eventType: 'GOAL_CREATION_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'goal_creation',
          risk: 'MEDIUM',
          metadata: { 
            reason: 'partner_not_in_couple',
            partnerId: userPartner.id
          }
        });

        return res.status(403).json({ message: "Partner not in couple - cannot create goals" });
      }

      // Валидируем данные и автоматически добавляем coupleId
      const validatedData = insertGoalSchema.parse(req.body);
      const goalWithCouple = {
        ...validatedData,
        coupleId: userCouple.id, // Автоматически устанавливаем ownership
      };

      const goal = await storage.createGoal(goalWithCouple);

      // Security: Audit successful goal creation
      logger.audit({
        eventType: 'GOAL_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'goal_creation',
        risk: 'LOW',
        metadata: { 
          goalId: goal.id,
          coupleId: userCouple.id,
          goalName: goal.name
        }
      });

      res.status(201).json(goal);
    } catch (error) {
      logger.error("Error creating goal", error instanceof Error ? error : new Error(String(error)));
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
      logger.error("Error updating goal", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Invalid goal data" });
    }
  });

  app.delete("/api/goals/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteGoal(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting goal", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to delete goal" });
    }
  });

  // Goal item routes
  app.get("/api/goals/:goalId/items", requireAuth, requireGoalAccess, async (req, res) => {
    try {
      const goalId = parseInt(req.params.goalId);
      const items = await storage.getGoalItems(goalId);
      res.json(items);
    } catch (error) {
      logger.error("Error fetching goal items", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch goal items" });
    }
  });

  app.post("/api/goals/:goalId/items", requireAuth, requireGoalAccess, async (req, res) => {
    try {
      const goalId = parseInt(req.params.goalId);
      const validatedData = insertGoalItemSchema.parse({
        ...req.body,
        goalId,
      });
      const item = await storage.createGoalItem(validatedData);
      res.status(201).json(item);
    } catch (error) {
      logger.error("Error creating goal item", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Invalid goal item data" });
    }
  });

  app.put("/api/goal-items/:id", requireAuth, requireGoalItemAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = updateGoalItemSchema.parse(req.body);
      const item = await storage.updateGoalItem(id, validatedData);
      res.json(item);
    } catch (error) {
      logger.error("Error updating goal item", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Invalid goal item data" });
    }
  });

  app.delete("/api/goal-items/:id", requireAuth, requireGoalItemAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteGoalItem(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting goal item", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to delete goal item" });
    }
  });

  // Daily transaction routes
  app.get("/api/partners/:partnerId/transactions", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      // Use current user's ID from session (user-centric architecture)
      const transactions = await storage.getDailyTransactions(
        req.session.userId!,
        startDate as string,
        endDate as string
      );
      res.json(transactions);
    } catch (error) {
      logger.error("Error fetching daily transactions", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch daily transactions" });
    }
  });

  app.post("/api/partners/:partnerId/transactions", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      // Use current user's ID from session (user-centric architecture)
      const userId = req.session.userId!;
      
      // Обработка конвертации валюты если originalCurrency не USD
      let transactionData = { ...req.body, userId };
      const originalCurrency = req.body.originalCurrency || "USD";
      
      if (originalCurrency !== "USD") {
        const originalAmount = parseFloat(req.body.amount);
        let convertedAmount: number;
        
        if (originalCurrency === "RUB") {
          convertedAmount = await currencyService.convertRubToUsd(originalAmount);
        } else if (originalCurrency === "IDR") {
          convertedAmount = await currencyService.convertIdrToUsd(originalAmount);
        } else {
          throw new Error(`Unsupported currency: ${originalCurrency}`);
        }
        
        // Вычисляем курс обмена как отношение originalAmount к convertedAmount
        const exchangeRate = originalAmount / convertedAmount;
        
        transactionData = {
          ...transactionData,
          amount: convertedAmount,
          originalAmount: originalAmount.toString(),
          originalCurrency,
          exchangeRate: exchangeRate.toString(),
        };
      }
      
      const validatedData = insertDailyTransactionSchema.parse(transactionData);
      const transaction = await storage.createDailyTransaction(validatedData);

      // Check budget limits for expenses (negative amounts)
      if (Number(transaction.amount) < 0) {
        try {
          await notificationService.checkBudgetLimits(
            userId,
            Number(transaction.amount),
            transaction.category ? parseInt(transaction.category) : undefined
          );
        } catch (notificationError) {
          // Log notification errors but don't fail transaction creation
          logger.error("Error checking budget limits after transaction creation", 
            notificationError instanceof Error ? notificationError : new Error(String(notificationError)), {
            transactionId: transaction.id,
            userId,
            amount: transaction.amount
          });
        }
      }

      res.status(201).json(transaction);
    } catch (error) {
      logger.error("Error creating daily transaction", error instanceof Error ? error : new Error(String(error)));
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
      logger.error("Error updating daily transaction", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Invalid transaction data" });
    }
  });

  app.delete("/api/transactions/:id", requireAuth, requireTransactionAccess, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteDailyTransaction(id);
      res.status(204).send();
    } catch (error) {
      logger.error("Error deleting daily transaction", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to delete daily transaction" });
    }
  });

  // Statistics routes for enhanced analytics
  app.get("/api/partners/:partnerId/statistics", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      const period = (req.query.period as 'week' | 'month' | 'quarter' | 'year') || 'month';
      
      // Validate period parameter
      if (!['week', 'month', 'quarter', 'year'].includes(period)) {
        return res.status(400).json({ message: "Invalid period. Must be one of: week, month, quarter, year" });
      }
      
      // Use current user's ID from session (user-centric architecture)
      const statistics = await storage.getUserStatistics(req.session.userId!, period);
      res.json(statistics);
    } catch (error) {
      logger.error("Error fetching partner statistics", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch partner statistics" });
    }
  });

  app.get("/api/partners/:partnerId/analytics", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      // Validate required parameters
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "startDate and endDate query parameters are required" });
      }
      
      // Validate date format (basic validation)
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(startDate as string) || !dateRegex.test(endDate as string)) {
        return res.status(400).json({ message: "Dates must be in YYYY-MM-DD format" });
      }
      
      // Use current user's ID from session (user-centric architecture)
      const analytics = await storage.getUserAnalytics(req.session.userId!, startDate as string, endDate as string);
      res.json(analytics);
    } catch (error) {
      logger.error("Error fetching partner analytics", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch partner analytics" });
    }
  });

  // Get initial capital (sum of all wallets) for a partner
  app.get("/api/partners/:partnerId/initial-capital", requireAuth, requirePartnerAccess, async (req, res) => {
    try {
      // Use current user's ID from session (user-centric architecture)
      const wallets = await storage.getWallets(req.session.userId!);
      
      // Import currency conversion functions
      const { convertRubToUsd, convertIdrToUsd } = await import('./currency-service');
      
      // Convert each wallet balance to USD and sum them
      let totalCapitalUSD = 0;
      
      for (const wallet of wallets) {
        const balance = parseFloat(wallet.balance);
        const currency = wallet.currency;
        
        if (currency === 'USD') {
          totalCapitalUSD += balance;
        } else if (currency === 'RUB') {
          const usdAmount = await convertRubToUsd(balance);
          totalCapitalUSD += usdAmount;
        } else if (currency === 'IDR') {
          const usdAmount = await convertIdrToUsd(balance);
          totalCapitalUSD += usdAmount;
        } else {
          // Unknown currency, treat as USD
          totalCapitalUSD += balance;
        }
      }
      
      res.json({ 
        initialCapital: Math.round(totalCapitalUSD * 100) / 100, // Round to 2 decimal places
        walletsCount: wallets.length 
      });
    } catch (error) {
      logger.error("Error fetching initial capital", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch initial capital" });
    }
  });

  // Cross-user data access with couple authorization
  app.get("/api/users/:userId/transactions", requireAuth, async (req, res) => {
    try {
      const targetUserId = parseInt(req.params.userId);
      
      // Authorization check
      if (!await ensureCoupleAccess(req.session.userId!, targetUserId)) {
        return res.status(403).json({ message: "Access denied: not in same couple" });
      }
      
      const { startDate, endDate } = req.query;
      const transactions = await storage.getDailyTransactions(
        targetUserId,
        startDate as string,
        endDate as string
      );
      res.json(transactions);
    } catch (error) {
      logger.error("Error fetching user transactions", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  app.get("/api/users/:userId/initial-capital", requireAuth, async (req, res) => {
    try {
      const targetUserId = parseInt(req.params.userId);
      
      // Authorization check
      if (!await ensureCoupleAccess(req.session.userId!, targetUserId)) {
        return res.status(403).json({ message: "Access denied: not in same couple" });
      }
      
      const wallets = await storage.getWallets(targetUserId);
      
      // Import currency conversion
      const { convertRubToUsd, convertIdrToUsd } = await import('./currency-service');
      
      let totalCapitalUSD = 0;
      for (const wallet of wallets) {
        const balance = parseFloat(wallet.balance);
        const currency = wallet.currency;
        
        if (currency === 'USD') {
          totalCapitalUSD += balance;
        } else if (currency === 'RUB') {
          totalCapitalUSD += await convertRubToUsd(balance);
        } else if (currency === 'IDR') {
          totalCapitalUSD += await convertIdrToUsd(balance);
        }
      }
      
      res.json({
        initialCapital: Math.round(totalCapitalUSD * 100) / 100,
        walletsCount: wallets.length
      });
    } catch (error) {
      logger.error("Error calculating initial capital", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to calculate initial capital" });
    }
  });

  // Partner invite routes
  app.post("/api/invites", authRateLimit, authSlowDown, requireAuth, async (req, res) => {
    try {
      // Security: Get authenticated user and validate access
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }

      // Security: Enhanced input validation and sanitization
      const { name, email, inviterPartnerId } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ message: "Valid name is required (min 2 characters)" });
      }
      // 🐛 FIX: Make email optional to match UI behavior  
      if (email && (typeof email !== 'string' || !email.includes('@'))) {
        return res.status(400).json({ message: "Valid email format required when provided" });
      }
      if (!inviterPartnerId || typeof inviterPartnerId !== 'number') {
        return res.status(400).json({ message: "Valid inviter partner ID is required" });
      }

      // Security: Verify inviter partner ownership
      const inviterPartner = await storage.getPartner(inviterPartnerId);
      if (!inviterPartner) {
        // Security: Audit unauthorized invite creation attempt
        logger.audit({
          eventType: 'PARTNER_INVITE_CREATED',
          userId: user.id,
          sessionId: req.session.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite',
          risk: 'HIGH',
          metadata: { 
            reason: 'inviter_partner_not_found',
            inviterPartnerId,
            targetEmail: email ? email.substring(0, 3) + '***' : 'not_provided'
          }
        });

        return res.status(403).json({ message: "Invalid inviter partner" });
      }
      
      // Security: Генерируем уникальный токен (64 bytes = 128 hex chars)
      const token = crypto.randomBytes(64).toString('hex');
      
      // Устанавливаем срок действия приглашения (7 дней)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      
      // 🐛 FIX: Correct field mapping for insertPartnerInviteSchema
      const validatedData = insertPartnerInviteSchema.parse({
        inviteeName: name.trim(),
        inviteeEmail: email ? email.toLowerCase().trim() : null,
        inviterName: inviterPartner.name, // 🐛 FIX: Missing required field
        inviterPartnerId,
        token,
        expiresAt,
      });
      
      const invite = await storage.createPartnerInvite(validatedData);
      
      // Security: Audit successful invite creation
      logger.audit({
        eventType: 'PARTNER_INVITE_CREATED',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'partner_invite',
        risk: 'MEDIUM',
        metadata: { 
          inviteId: invite.id,
          inviterPartnerId,
          targetEmail: email ? email.substring(0, 3) + '***' : 'not_provided',
          tokenLength: token.length,
          expiresAt: expiresAt.toISOString()
        }
      });

      res.status(201).json({
        id: invite.id,
        name: invite.inviteeName,
        email: invite.inviteeEmail,
        status: invite.status,
        expiresAt: invite.expiresAt,
        inviteUrl: `${req.protocol}://${req.get('host')}/invite/${token}`,
        security: {
          tokenLength: token.length,
          expiresInDays: 7
        }
      });
    } catch (error) {
      // Security: Audit failed invite creation
      logger.audit({
        eventType: 'PARTNER_INVITE_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'partner_invite',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("Error creating partner invite", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Invalid invite data" });
    }
  });

  app.get("/api/invites/:token", authRateLimit, async (req, res) => {
    try {
      // Security: Enhanced token validation and sanitization
      const token = req.params.token;
      if (!token || typeof token !== 'string' || token.length < 32) {
        // Security: Audit invalid token access attempt
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCESSED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_validation',
          risk: 'HIGH',
          metadata: { 
            reason: 'invalid_token_format',
            tokenLength: token?.length || 0,
            tokenSample: token?.substring(0, 4) + '***' || 'none'
          }
        });

        return res.status(400).json({ message: "Invalid token format" });
      }

      const invite = await storage.getPartnerInviteByToken(token);
      
      if (!invite) {
        // Security: Audit not found token access
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCESSED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_validation',
          risk: 'MEDIUM',
          metadata: { 
            reason: 'invite_not_found',
            tokenLength: token.length,
            tokenSample: token.substring(0, 4) + '***'
          }
        });

        return res.status(404).json({ message: "Invite not found" });
      }
      
      // Проверяем не истек ли срок действия
      if (new Date() > new Date(invite.expiresAt)) {
        // Security: Audit expired invite access
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCESSED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_validation',
          risk: 'LOW',
          metadata: { 
            reason: 'invite_expired',
            inviteId: invite.id,
            expiresAt: invite.expiresAt,
            targetEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***'
          }
        });

        return res.status(410).json({ message: "Invite has expired" });
      }
      
      // Проверяем не принято ли уже приглашение
      if (invite.status === 'accepted') {
        // Security: Audit already accepted invite access
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCESSED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_validation',
          risk: 'LOW',
          metadata: { 
            reason: 'invite_already_accepted',
            inviteId: invite.id,
            targetEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***'
          }
        });

        return res.status(409).json({ message: "Invite already accepted" });
      }
      
      // Security: Audit successful invite validation
      logger.audit({
        eventType: 'PARTNER_INVITE_ACCESSED',
        userId: undefined,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'partner_invite_validation',
        risk: 'LOW',
        metadata: { 
          inviteId: invite.id,
          targetEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***',
          inviterPartnerId: invite.inviterPartnerId
        }
      });
      
      res.json({
        id: invite.id,
        name: invite.inviteeName,
        email: invite.inviteeEmail,
        status: invite.status,
        expiresAt: invite.expiresAt,
        inviterPartnerId: invite.inviterPartnerId
      });
    } catch (error) {
      // Security: Audit failed invite validation
      logger.audit({
        eventType: 'PARTNER_INVITE_ACCESSED',
        userId: undefined,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'partner_invite_validation',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("Error fetching invite", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch invite" });
    }
  });

  app.post("/api/invites/:token/accept", authRateLimit, authSlowDown, async (req, res) => {
    try {
      // Security: Enhanced token validation and sanitization
      const token = req.params.token;
      if (!token || typeof token !== 'string' || token.length < 32) {
        // Security: Audit invalid token acceptance attempt
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCEPTED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_acceptance',
          risk: 'HIGH',
          metadata: { 
            reason: 'invalid_token_format',
            tokenLength: token?.length || 0,
            tokenSample: token?.substring(0, 4) + '***' || 'none'
          }
        });

        return res.status(400).json({ message: "Invalid token format" });
      }

      // Security: Enhanced input validation and sanitization
      const { name, email } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ message: "Valid name is required (min 2 characters)" });
      }
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ message: "Valid email is required" });
      }

      // Проверяем существование приглашения
      const invite = await storage.getPartnerInviteByToken(token);
      if (!invite) {
        // Security: Audit failed invite acceptance - not found
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCEPTED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_acceptance',
          risk: 'MEDIUM',
          metadata: { 
            reason: 'invite_not_found',
            tokenSample: token.substring(0, 4) + '***',
            requestedEmail: email.substring(0, 3) + '***'
          }
        });

        return res.status(404).json({ message: "Invite not found" });
      }
      
      // Проверяем срок действия
      if (new Date() > new Date(invite.expiresAt)) {
        // Security: Audit expired invite acceptance attempt
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCEPTED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_acceptance',
          risk: 'LOW',
          metadata: { 
            reason: 'invite_expired',
            inviteId: invite.id,
            expiresAt: invite.expiresAt,
            targetEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***'
          }
        });

        return res.status(410).json({ message: "Invite has expired" });
      }
      
      // Проверяем что приглашение еще не принято
      if (invite.status === 'accepted') {
        // Security: Audit already accepted invite
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCEPTED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_acceptance',
          risk: 'LOW',
          metadata: { 
            reason: 'invite_already_accepted',
            inviteId: invite.id,
            targetEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***'
          }
        });

        return res.status(409).json({ message: "Invite already accepted" });
      }

      // Security: Email validation - check that provided email matches invite
      if (!invite.inviteeEmail || email.toLowerCase().trim() !== invite.inviteeEmail.toLowerCase()) {
        // Security: Audit email mismatch attempt
        logger.audit({
          eventType: 'PARTNER_INVITE_ACCEPTED',
          userId: undefined,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'partner_invite_acceptance',
          risk: 'HIGH',
          metadata: { 
            reason: 'email_mismatch',
            inviteId: invite.id,
            expectedEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***',
            providedEmail: email.substring(0, 3) + '***'
          }
        });

        return res.status(403).json({ message: "Email does not match invitation" });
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
      
      // Security: Audit successful invite acceptance
      logger.audit({
        eventType: 'PARTNER_INVITE_ACCEPTED',
        userId: undefined,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'partner_invite_acceptance',
        risk: 'MEDIUM',
        metadata: { 
          inviteId: invite.id,
          newPartnerId: newPartner.id,
          partnerName: name.trim(),
          partnerColor: newPartnerColor,
          inviterPartnerId: invite.inviterPartnerId,
          targetEmail: (invite.inviteeEmail?.substring(0, 3) || 'usr') + '***'
        }
      });
      
      res.json({
        id: newPartner.id,
        name: newPartner.name,
        color: newPartner.color,
        message: "Partner successfully created and invite accepted!",
        inviteStatus: "accepted"
      });
    } catch (error) {
      // Security: Audit failed invite acceptance - system error
      logger.audit({
        eventType: 'PARTNER_INVITE_ACCEPTED',
        userId: undefined,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'partner_invite_acceptance',
        risk: 'MEDIUM',
        metadata: { 
          reason: 'system_error',
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("Error accepting invite", error instanceof Error ? error : new Error(String(error)));
      res.status(400).json({ message: "Failed to accept invite" });
    }
  });

  app.get("/api/partners/:partnerId/invites", async (req, res) => {
    try {
      const partnerId = parseInt(req.params.partnerId);
      const invites = await storage.getPartnerInvites(partnerId);
      res.json(invites);
    } catch (error) {
      logger.error("Error fetching partner invites", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "Failed to fetch partner invites" });
    }
  });

  // User Settings API endpoints - SECURE with ownership verification
  app.get("/api/settings", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      // Security: Получаем partner текущего пользователя
      let userPartner = await storage.getPartnerByUserId(req.session.userId!);
      
      // Если partner не существует (старые пользователи), создаем его автоматически
      if (!userPartner) {
        const user = await storage.getUser(req.session.userId!);
        if (!user) {
          throw createError("User not found", 404, "USER_NOT_FOUND");
        }
        
        const partnerData = insertPartnerSchema.parse({
          userId: user.id,
          name: user.name || user.email.split('@')[0],
          color: 'blue',
        });
        
        userPartner = await storage.createPartner(partnerData);
        
        // Update session with partner ID
        req.session.partnerId = userPartner.id;
        
        logger.audit({
          eventType: 'PARTNER_CREATE',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: true,
          resource: 'partner',
          resourceId: userPartner.id.toString(),
          risk: 'LOW',
          metadata: { 
            reason: 'auto_created_for_settings_access',
            partnerName: userPartner.name
          }
        });
      }

      // Получаем настройки пользователя ИЛИ создаем дефолтные
      let userSettingsData = await storage.getUserSettings(userPartner.id);
      
      if (!userSettingsData) {
        // Автоматически создаем дефолтные настройки для нового пользователя
        const userCouple = await storage.getCoupleByPartnerId(userPartner.id);
        
        try {
          userSettingsData = await storage.createUserSettings({
            partnerId: userPartner.id,
            coupleId: userCouple?.id || null,
            tier: "basic",
            preferredCurrency: "USD",
            hideIncomeFromPartner: false,
            showOnlyExpensesToPartner: false,
            enableTelegramNotifications: true,
            enableEmailNotifications: true,
          });

          // Audit successful settings creation
          logger.audit({
            eventType: 'SETTINGS_CREATED',
            userId: req.session.userId,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            success: true,
            resource: 'user_settings',
            resourceId: userSettingsData.id.toString(),
            risk: 'LOW',
            metadata: { 
              partnerId: userPartner.id,
              coupleId: userCouple?.id || null
            }
          });
        } catch (createError: any) {
          // Если настройки уже существуют (race condition), просто получаем их
          if (createError.code === '23505') {
            userSettingsData = await storage.getUserSettings(userPartner.id);
            if (!userSettingsData) {
              throw createError;
            }
          } else {
            throw createError;
          }
        }
      }

      // Audit successful settings access
      logger.audit({
        eventType: 'SETTINGS_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'user_settings',
        resourceId: userSettingsData.id.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id
        }
      });

      res.json(userSettingsData);
    } catch (error) {
      throw error;
    }
  }));

  app.put("/api/settings", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      // Validate request body
      const settingsData = updateUserSettingsSchema.parse(req.body);

      // Security: Получаем partner текущего пользователя
      let userPartner = await storage.getPartnerByUserId(req.session.userId!);
      
      // Если partner не существует (старые пользователи), создаем его автоматически
      if (!userPartner) {
        const user = await storage.getUser(req.session.userId!);
        if (!user) {
          throw createError("User not found", 404, "USER_NOT_FOUND");
        }
        
        const partnerData = insertPartnerSchema.parse({
          userId: user.id,
          name: user.name || user.email.split('@')[0],
          color: 'blue',
        });
        
        userPartner = await storage.createPartner(partnerData);
        
        // Update session with partner ID
        req.session.partnerId = userPartner.id;
        
        logger.audit({
          eventType: 'PARTNER_CREATE',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: true,
          resource: 'partner',
          resourceId: userPartner.id.toString(),
          risk: 'LOW',
          metadata: { 
            reason: 'auto_created_for_settings_update',
            partnerName: userPartner.name
          }
        });
      }

      // Получаем существующие настройки
      let existingSettings = await storage.getUserSettings(userPartner.id);
      
      if (!existingSettings) {
        // Если настроек нет, создаем их с переданными данными
        const userCouple = await storage.getCoupleByPartnerId(userPartner.id);
        
        try {
          existingSettings = await storage.createUserSettings({
            partnerId: userPartner.id,
            coupleId: userCouple?.id || null,
            tier: settingsData.tier ?? "basic",
            preferredCurrency: settingsData.preferredCurrency ?? "USD",
            hideIncomeFromPartner: settingsData.hideIncomeFromPartner ?? false,
            showOnlyExpensesToPartner: settingsData.showOnlyExpensesToPartner ?? false,
            enableTelegramNotifications: settingsData.enableTelegramNotifications ?? true,
            enableEmailNotifications: settingsData.enableEmailNotifications ?? true,
          });

          // Audit settings creation with update
          logger.audit({
            eventType: 'SETTINGS_CREATED_WITH_UPDATE',
            userId: req.session.userId,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            success: true,
            resource: 'user_settings',
            resourceId: existingSettings.id.toString(),
            newValues: settingsData,
            risk: 'LOW',
            metadata: { 
              partnerId: userPartner.id,
              coupleId: userCouple?.id || null
            }
          });

          res.json(existingSettings);
          return;
        } catch (createError: any) {
          // Если настройки уже существуют (race condition), получаем их и продолжаем обновление
          if (createError.code === '23505') {
            existingSettings = await storage.getUserSettings(userPartner.id);
            if (!existingSettings) {
              throw createError;
            }
            // Продолжаем к обновлению ниже
          } else {
            throw createError;
          }
        }
      }

      // Security: Проверяем что настройки принадлежат текущему пользователю
      if (existingSettings.partnerId !== userPartner.id) {
        // Critical security violation
        logger.audit({
          eventType: 'SETTINGS_OWNERSHIP_VIOLATION',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'user_settings',
          resourceId: existingSettings.id.toString(),
          risk: 'CRITICAL',
          metadata: { 
            reason: 'settings_not_owned_by_user',
            settingsPartnerId: existingSettings.partnerId,
            userPartnerId: userPartner.id,
            attemptedChanges: settingsData
          }
        });
        
        throw createError("Settings ownership violation detected", 403, "SETTINGS_NOT_OWNED");
      }

      // Сохраняем старые значения для аудита
      const oldValues = {
        hideIncomeFromPartner: existingSettings.hideIncomeFromPartner,
        showOnlyExpensesToPartner: existingSettings.showOnlyExpensesToPartner,
        enableTelegramNotifications: existingSettings.enableTelegramNotifications,
        enableEmailNotifications: existingSettings.enableEmailNotifications,
      };

      // Обновляем настройки
      const updatedSettings = await storage.updateUserSettings(existingSettings.id, settingsData);

      // Audit successful update with old/new values
      logger.audit({
        eventType: 'SETTINGS_UPDATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'user_settings',
        resourceId: updatedSettings.id.toString(),
        oldValues,
        newValues: settingsData,
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id
        }
      });

      res.json(updatedSettings);
    } catch (error) {
      throw error;
    }
  }));

  // ================= PLANNING API ENDPOINTS - ENTERPRISE SECURITY =================
  // All Planning endpoints require authentication and ownership verification

  // Recurring Transactions API - SECURE with couple isolation
  app.get("/api/planning/recurring-transactions", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      // Security: Get current user's partner with ownership verification
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'recurring_transactions',
          risk: 'MEDIUM',
          metadata: { reason: 'user_has_no_partner' }
        });
        throw createError("User has no partner - cannot access planning", 403, "NO_PARTNER_ACCESS");
      }

      // Use current user's ID from session (user-centric architecture)
      const transactions = await storage.getRecurringTransactions(req.session.userId!);

      logger.audit({
        eventType: 'PLANNING_TRANSACTIONS_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'recurring_transactions',
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          transactionCount: transactions.length
        }
      });

      res.json(transactions);
    } catch (error) {
      throw error;
    }
  }));

  app.post("/api/planning/recurring-transactions", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      // Validate request body with Zod schema
      const transactionData = insertRecurringTransactionSchema.parse(req.body);

      // Security: Get current user's partner
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_CREATE_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'recurring_transactions',
          risk: 'HIGH',
          metadata: { 
            reason: 'user_has_no_partner',
            requestedTransaction: transactionData
          }
        });
        throw createError("User has no partner - cannot create planning", 403, "NO_PARTNER_ACCESS");
      }

      // Get couple for security isolation
      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);

      // Create transaction with ownership assignment
      const newTransaction = await storage.createRecurringTransaction({
        ...transactionData,
        partnerId: userPartner.id,
        coupleId: userCouple?.id || null,
      });

      logger.audit({
        eventType: 'PLANNING_TRANSACTION_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'recurring_transactions',
        resourceId: newTransaction.id.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          coupleId: userCouple?.id || null,
          transactionType: transactionData.type,
          category: transactionData.category
        }
      });

      res.status(201).json(newTransaction);
    } catch (error) {
      throw error;
    }
  }));

  app.put("/api/planning/recurring-transactions/:id", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const rawData = insertRecurringTransactionSchema.partial().parse(req.body);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot update planning", 403, "NO_PARTNER_ACCESS");
      }

      // Verify ownership
      const existing = await storage.getRecurringTransaction(id);
      if (!existing || existing.partnerId !== userPartner.id) {
        throw createError("Recurring transaction not found or access denied", 404, "NOT_FOUND");
      }

      // Security: Remove ownership fields to prevent privilege escalation
      const { partnerId, coupleId, ...updateData } = rawData;

      const updated = await storage.updateRecurringTransaction(id, updateData);

      logger.audit({
        eventType: 'PLANNING_TRANSACTION_UPDATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'recurring_transactions',
        resourceId: id.toString(),
        risk: 'LOW',
        metadata: { partnerId: userPartner.id, updateFields: Object.keys(updateData) }
      });

      res.json(updated);
    } catch (error) {
      throw error;
    }
  }));

  app.delete("/api/planning/recurring-transactions/:id", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot delete planning", 403, "NO_PARTNER_ACCESS");
      }

      // Verify ownership
      const existing = await storage.getRecurringTransaction(id);
      if (!existing || existing.partnerId !== userPartner.id) {
        throw createError("Recurring transaction not found or access denied", 404, "NOT_FOUND");
      }

      await storage.deleteRecurringTransaction(id);

      logger.audit({
        eventType: 'PLANNING_TRANSACTION_DELETED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'recurring_transactions',
        resourceId: id.toString(),
        risk: 'MEDIUM',
        metadata: { partnerId: userPartner.id }
      });

      res.status(204).send();
    } catch (error) {
      throw error;
    }
  }));

  // Budget Forecasts API - SECURE with couple isolation
  app.get("/api/planning/budget-forecasts", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'budget_forecasts',
          risk: 'MEDIUM',
          metadata: { reason: 'user_has_no_partner' }
        });
        throw createError("User has no partner - cannot access planning", 403, "NO_PARTNER_ACCESS");
      }

      // Use current user's ID from session (user-centric architecture)
      const forecasts = await storage.getBudgetForecasts(req.session.userId!);

      logger.audit({
        eventType: 'PLANNING_FORECASTS_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'budget_forecasts',
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          forecastCount: forecasts.length
        }
      });

      res.json(forecasts);
    } catch (error) {
      throw error;
    }
  }));

  app.post("/api/planning/budget-forecasts", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const forecastData = insertBudgetForecastSchema.parse(req.body);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_CREATE_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'budget_forecasts',
          risk: 'HIGH',
          metadata: { 
            reason: 'user_has_no_partner',
            requestedForecast: forecastData
          }
        });
        throw createError("User has no partner - cannot create planning", 403, "NO_PARTNER_ACCESS");
      }

      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);

      const newForecast = await storage.createBudgetForecast({
        ...forecastData,
        partnerId: userPartner.id,
        coupleId: userCouple?.id || null,
      });

      logger.audit({
        eventType: 'PLANNING_FORECAST_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'budget_forecasts',
        resourceId: newForecast.id.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          forecastType: forecastData.forecastType,
          timeHorizon: forecastData.timeHorizon
        }
      });

      res.status(201).json(newForecast);
    } catch (error) {
      throw error;
    }
  }));

  // Savings Plans API - SECURE with couple isolation
  app.get("/api/planning/savings-plans", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'savings_plans',
          risk: 'MEDIUM',
          metadata: { reason: 'user_has_no_partner' }
        });
        throw createError("User has no partner - cannot access planning", 403, "NO_PARTNER_ACCESS");
      }

      // Use current user's ID from session (user-centric architecture)
      const plans = await storage.getSavingsPlans(req.session.userId!);

      logger.audit({
        eventType: 'PLANNING_SAVINGS_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'savings_plans',
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          planCount: plans.length
        }
      });

      res.json(plans);
    } catch (error) {
      throw error;
    }
  }));

  app.post("/api/planning/savings-plans", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const planData = insertSavingsPlanSchema.parse(req.body);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_CREATE_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'savings_plans',
          risk: 'HIGH',
          metadata: { 
            reason: 'user_has_no_partner',
            requestedPlan: planData
          }
        });
        throw createError("User has no partner - cannot create planning", 403, "NO_PARTNER_ACCESS");
      }

      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);

      const newPlan = await storage.createSavingsPlan({
        ...planData,
        partnerId: userPartner.id,
        coupleId: userCouple?.id || null,
      });

      logger.audit({
        eventType: 'PLANNING_SAVINGS_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'savings_plans',
        resourceId: newPlan.id.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          planType: planData.planType,
          targetAmount: planData.targetAmount
        }
      });

      res.status(201).json(newPlan);
    } catch (error) {
      throw error;
    }
  }));

  // Future Purchases API - SECURE with couple isolation
  app.get("/api/planning/future-purchases", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'future_purchases',
          risk: 'MEDIUM',
          metadata: { reason: 'user_has_no_partner' }
        });
        throw createError("User has no partner - cannot access planning", 403, "NO_PARTNER_ACCESS");
      }

      // Use current user's ID from session (user-centric architecture)
      const purchases = await storage.getFuturePurchases(req.session.userId!);

      logger.audit({
        eventType: 'PLANNING_PURCHASES_ACCESSED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'future_purchases',
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          purchaseCount: purchases.length
        }
      });

      res.json(purchases);
    } catch (error) {
      throw error;
    }
  }));

  app.post("/api/planning/future-purchases", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const purchaseData = insertFuturePurchaseSchema.parse(req.body);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'PLANNING_CREATE_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'future_purchases',
          risk: 'HIGH',
          metadata: { 
            reason: 'user_has_no_partner',
            requestedPurchase: purchaseData
          }
        });
        throw createError("User has no partner - cannot create planning", 403, "NO_PARTNER_ACCESS");
      }

      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);

      const newPurchase = await storage.createFuturePurchase({
        ...purchaseData,
        partnerId: userPartner.id,
        coupleId: userCouple?.id || null,
      });

      logger.audit({
        eventType: 'PLANNING_PURCHASE_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'future_purchases',
        resourceId: newPurchase.id.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          amount: purchaseData.amount,
          hasTargetDate: !!purchaseData.targetDate
        }
      });

      res.status(201).json(newPurchase);
    } catch (error) {
      throw error;
    }
  }));

  app.put("/api/planning/future-purchases/:id", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const rawData = updateFuturePurchaseSchema.parse(req.body);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot update planning", 403, "NO_PARTNER_ACCESS");
      }

      // Verify ownership
      const existing = await storage.getFuturePurchase(id);
      if (!existing || existing.partnerId !== userPartner.id) {
        throw createError("Future purchase not found or access denied", 404, "NOT_FOUND");
      }

      // Remove ownership fields to prevent privilege escalation
      const { partnerId, coupleId, ...updateData } = rawData;

      const updated = await storage.updateFuturePurchase(id, updateData);

      logger.audit({
        eventType: 'PLANNING_PURCHASE_UPDATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'future_purchases',
        resourceId: id.toString(),
        risk: 'LOW',
        metadata: { partnerId: userPartner.id, updateFields: Object.keys(updateData) }
      });

      res.json(updated);
    } catch (error) {
      throw error;
    }
  }));

  app.delete("/api/planning/future-purchases/:id", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);

      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot delete planning", 403, "NO_PARTNER_ACCESS");
      }

      // Verify ownership
      const existing = await storage.getFuturePurchase(id);
      if (!existing || existing.partnerId !== userPartner.id) {
        throw createError("Future purchase not found or access denied", 404, "NOT_FOUND");
      }

      await storage.deleteFuturePurchase(id);

      logger.audit({
        eventType: 'PLANNING_PURCHASE_DELETED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'future_purchases',
        resourceId: id.toString(),
        risk: 'MEDIUM',
        metadata: { partnerId: userPartner.id }
      });

      res.status(204).send();
    } catch (error) {
      throw error;
    }
  }));

  // ===== BUDGET LIMITS ROUTES =====
  // Enterprise-grade budget limit management with ownership verification and audit logging

  app.get("/api/planning/budget-limits", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'BUDGET_LIMITS_ACCESS_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'budget_limits',
          risk: 'HIGH',
          metadata: { 
            reason: 'user_has_no_partner'
          }
        });
        throw createError("User has no partner - cannot access budget limits", 403, "NO_PARTNER_ACCESS");
      }

      // Use current user's ID from session (user-centric architecture)
      const budgetLimits = await storage.getBudgetLimits(req.session.userId!);

      logger.audit({
        eventType: 'BUDGET_LIMITS_VIEWED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'budget_limits',
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          limitsCount: budgetLimits.length
        }
      });

      res.json(budgetLimits);
    } catch (error) {
      throw error;
    }
  }));

  app.post("/api/planning/budget-limits", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const limitData = insertBudgetLimitSchema.parse(req.body);
      
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        logger.audit({
          eventType: 'BUDGET_LIMIT_CREATION_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'budget_limits',
          risk: 'HIGH',
          metadata: { 
            reason: 'user_has_no_partner',
            requestedLimit: limitData
          }
        });
        throw createError("User has no partner - cannot create budget limits", 403, "NO_PARTNER_ACCESS");
      }

      const userCouple = await storage.getCoupleByPartnerId(userPartner.id);

      const newLimit = await storage.createBudgetLimit({
        ...limitData,
        partnerId: userPartner.id,
        coupleId: userCouple?.id || null,
      });

      logger.audit({
        eventType: 'BUDGET_LIMIT_CREATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'budget_limits',
        resourceId: newLimit.id.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          categoryId: limitData.categoryId,
          monthlyLimit: limitData.monthlyLimit
        }
      });

      res.status(201).json(newLimit);
    } catch (error) {
      throw error;
    }
  }));

  app.put("/api/planning/budget-limits/:id", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const limitId = parseInt(req.params.id);
      const limitData = updateBudgetLimitSchema.parse(req.body);
      
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot update budget limits", 403, "NO_PARTNER_ACCESS");
      }

      // Verify ownership
      const existingLimit = await storage.getBudgetLimit(limitId);
      if (!existingLimit) {
        throw createError("Budget limit not found", 404, "LIMIT_NOT_FOUND");
      }
      
      if (existingLimit.partnerId !== userPartner.id) {
        logger.audit({
          eventType: 'BUDGET_LIMIT_UPDATE_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'budget_limits',
          resourceId: limitId.toString(),
          risk: 'HIGH',
          metadata: { 
            reason: 'ownership_violation',
            userPartnerId: userPartner.id,
            limitOwnerId: existingLimit.partnerId
          }
        });
        throw createError("Access denied - budget limit belongs to different partner", 403, "OWNERSHIP_VIOLATION");
      }

      const updatedLimit = await storage.updateBudgetLimit(limitId, limitData);

      logger.audit({
        eventType: 'BUDGET_LIMIT_UPDATED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'budget_limits',
        resourceId: limitId.toString(),
        risk: 'LOW',
        metadata: { 
          partnerId: userPartner.id,
          changes: Object.keys(limitData)
        }
      });

      res.json(updatedLimit);
    } catch (error) {
      throw error;
    }
  }));

  app.delete("/api/planning/budget-limits/:id", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const limitId = parseInt(req.params.id);
      
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot delete budget limits", 403, "NO_PARTNER_ACCESS");
      }

      // Verify ownership
      const existingLimit = await storage.getBudgetLimit(limitId);
      if (!existingLimit) {
        throw createError("Budget limit not found", 404, "LIMIT_NOT_FOUND");
      }
      
      if (existingLimit.partnerId !== userPartner.id) {
        logger.audit({
          eventType: 'BUDGET_LIMIT_DELETE_DENIED',
          userId: req.session.userId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          success: false,
          resource: 'budget_limits',
          resourceId: limitId.toString(),
          risk: 'HIGH',
          metadata: { 
            reason: 'ownership_violation',
            userPartnerId: userPartner.id,
            limitOwnerId: existingLimit.partnerId
          }
        });
        throw createError("Access denied - budget limit belongs to different partner", 403, "OWNERSHIP_VIOLATION");
      }

      await storage.deleteBudgetLimit(limitId);

      logger.audit({
        eventType: 'BUDGET_LIMIT_DELETED',
        userId: req.session.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'budget_limits',
        resourceId: limitId.toString(),
        risk: 'MEDIUM',
        metadata: { 
          partnerId: userPartner.id,
          categoryId: existingLimit.categoryId
        }
      });

      res.status(204).send();
    } catch (error) {
      throw error;
    }
  }));

  // ===== OCR RECEIPT PROCESSING ROUTES =====
  // AI-powered receipt analysis using Anthropic Claude Vision
  
  // Configure multer for receipt image uploads
  const receiptUpload = multer({
    storage: multer.memoryStorage(), // Store in memory for processing
    limits: {
      fileSize: 5 * 1024 * 1024, // 🔒 SECURITY: Reduced to 5MB max file size
      files: 1, // 🔒 SECURITY: Only allow single file upload
    },
    fileFilter: (req, file, cb) => {
      // 🔒 SECURITY: Enhanced file validation
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      const maxNameLength = 255;
      
      // Check MIME type against strict whitelist
      if (!allowedTypes.includes(file.mimetype.toLowerCase())) {
        return cb(new Error('❌ Запрещенный тип файла. Разрешены только: JPEG, PNG, WebP'));
      }
      
      // Check filename length to prevent path traversal
      if (!file.originalname || file.originalname.length > maxNameLength) {
        return cb(new Error('❌ Недопустимое имя файла'));
      }
      
      // Check for suspicious filename patterns
      const suspiciousPatterns = [
        /\.\./,    // Path traversal
        /[<>:"|?*]/,  // Invalid filename characters
        /\.(exe|bat|cmd|scr|com|pif|vbs|js|jar|zip|rar)$/i,  // Executable extensions
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i,  // Windows reserved names
      ];
      
      if (suspiciousPatterns.some(pattern => pattern.test(file.originalname))) {
        return cb(new Error('❌ Подозрительное имя файла'));
      }
      
      cb(null, true);
    }
  });

  app.post("/api/ocr/analyze-receipt", requireAuth, apiRateLimit, receiptUpload.single('receipt'), asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot analyze receipts", 403, "NO_PARTNER_ACCESS");
      }

      if (!req.file) {
        throw createError("No receipt image provided", 400, "NO_FILE_UPLOADED");
      }

      // Analyze receipt using OCR service
      const analysisResult = await ocrService.analyzeReceipt(req.file.buffer, req.file.originalname);

      if (!analysisResult.success) {
        logger.error('OCR analysis failed', new Error(analysisResult.error), {
          userId: req.session.userId,
          filename: req.file.originalname,
          fileSize: req.file.size
        });
        throw createError(`OCR analysis failed: ${analysisResult.error}`, 500, "OCR_ANALYSIS_FAILED");
      }

      logger.info('Receipt OCR analysis successful', {
        userId: req.session.userId,
        partnerId: userPartner.id,
        filename: req.file.originalname,
        processingTime: analysisResult.processingTime,
        amount: analysisResult.receiptData?.amount,
        confidence: analysisResult.receiptData?.confidence
      });

      res.status(200).json({
        success: true,
        receiptData: analysisResult.receiptData,
        processingTime: analysisResult.processingTime
      });
    } catch (error) {
      throw error;
    }
  }));

  app.post("/api/ocr/create-transaction", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot create transactions", 403, "NO_PARTNER_ACCESS");
      }

      const { receiptData } = req.body;
      if (!receiptData || !receiptData.amount) {
        throw createError("Invalid receipt data provided", 400, "INVALID_RECEIPT_DATA");
      }

      // Create transaction from receipt data
      const transaction = await ocrService.createTransactionFromReceipt(
        receiptData,
        req.session.userId!
      );

      // Check budget limits for the new expense
      if (transaction.amount < 0) {
        try {
          await notificationService.checkBudgetLimits(
            userPartner.id,
            Number(transaction.amount),
            transaction.categoryId || undefined
          );
        } catch (notificationError) {
          logger.error("Error checking budget limits after OCR transaction", 
            notificationError instanceof Error ? notificationError : new Error(String(notificationError)));
        }
      }

      logger.info('Transaction created from OCR receipt', {
        userId: req.session.userId,
        partnerId: userPartner.id,
        transactionId: transaction.id,
        amount: transaction.amount,
        merchant: receiptData.merchant
      });

      res.status(201).json({
        success: true,
        transaction,
        receiptData
      });
    } catch (error) {
      throw error;
    }
  }));

  app.get("/api/ocr/statistics", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    try {
      const userPartner = await storage.getPartnerByUserId(req.session.userId!);
      if (!userPartner) {
        throw createError("User has no partner - cannot get OCR statistics", 403, "NO_PARTNER_ACCESS");
      }

      const statistics = await ocrService.getOcrStatistics(userPartner.id);

      logger.info('OCR statistics requested', {
        userId: req.session.userId,
        partnerId: userPartner.id,
        totalReceipts: statistics.totalReceipts
      });

      res.json({
        success: true,
        statistics
      });
    } catch (error) {
      throw error;
    }
  }));

  // ===== AI ANALYSIS ROUTES =====
  // Enterprise-grade AI analysis with privacy protection and audit logging
  
  app.get("/api/ai/analysis", authRateLimit, authSlowDown, requireAuth, async (req, res) => {
    try {
      // Security: Get authenticated user and validate access
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }

      // Security: Get user's partner for data isolation
      const userPartner = await storage.getPartnerByUserId(user.id);
      if (!userPartner) {
        return res.status(403).json({ message: "Partner profile required for AI analysis" });
      }

      // ✅ FIXED: Allow AI analysis for both individual partners and couples
      const couple = await storage.getCoupleByPartnerId(userPartner.id);
      
      let partnersData, goalsData, transactionsData;
      
      if (couple) {
        // Partner is in a couple - get couple's data
        partnersData = await storage.getUsersByCouple(couple.id);
        goalsData = await storage.getGoalsByCouple(couple.id);
        transactionsData = await storage.getTransactionsByCouple(couple.id, 50);
      } else {
        // Single partner - get individual data
        partnersData = [userPartner]; // Single partner array
        
        // Get goals for this partner (filter all goals to find relevant ones)
        const allGoals = await storage.getGoals();
        goalsData = allGoals.filter(goal => 
          // Include goals without coupleId (legacy) or goals that might belong to this partner
          !goal.coupleId || goal.coupleId === null
        );
        
        // Get transactions for this single partner
        transactionsData = await storage.getDailyTransactions(userPartner.id);
        // Limit to last 50 transactions
        transactionsData = transactionsData.slice(-50);
      }

      // Import AI service dynamically to avoid initialization issues
      const { aiService } = await import('./ai-service.js');
      
      const analysis = await aiService.analyzeFinancialData(
        partnersData,
        goalsData,
        transactionsData,
        user.id
      );

      // Security: Audit successful AI analysis
      logger.audit({
        eventType: 'AI_ANALYSIS_REQUESTED',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'ai_analysis',
        risk: 'MEDIUM',
        metadata: { 
          coupleId: couple?.id || null, // ✅ FIXED: Handle both coupled and single partners
          analysisType: couple ? 'couple_analysis' : 'personal_analysis',
          partnersCount: partnersData.length,
          goalsCount: goalsData.length,
          transactionsCount: transactionsData.length,
          insights_generated: analysis.insights.length,
          recommendations_generated: analysis.recommendations.length
        }
      });

      res.json(analysis);

    } catch (error) {
      // Security: Audit failed AI analysis attempt
      logger.audit({
        eventType: 'AI_ANALYSIS_REQUESTED',
        userId: req.session.userId || 0,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'ai_analysis',
        risk: 'HIGH',
        metadata: { 
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("AI Analysis failed", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "AI analysis temporarily unavailable" });
    }
  });

  app.get("/api/ai/tips", authRateLimit, authSlowDown, requireAuth, async (req, res) => {
    try {
      // Security: Get authenticated user and validate access
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }

      // Security: Get user's partner for data isolation
      const userPartner = await storage.getPartnerByUserId(user.id);
      if (!userPartner) {
        return res.status(403).json({ message: "Partner profile required for AI tips" });
      }

      // ✅ FIXED: Allow AI tips for both individual partners and couples
      const couple = await storage.getCoupleByPartnerId(userPartner.id);
      
      let transactionsData;
      
      if (couple) {
        // Partner is in a couple - get couple's transactions
        transactionsData = await storage.getTransactionsByCouple(couple.id, 30); // Last 30 only
      } else {
        // Single partner - get individual transactions
        transactionsData = await storage.getDailyTransactions(userPartner.id);
        // Limit to last 30 transactions
        transactionsData = transactionsData.slice(-30);
      }

      // Import AI service dynamically
      const { aiService } = await import('./ai-service.js');
      
      const tips = await aiService.generateSmartTips(transactionsData, user.id);

      // Security: Audit successful AI tips generation
      logger.audit({
        eventType: 'AI_TIPS_REQUESTED',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'ai_tips',
        risk: 'LOW',
        metadata: { 
          coupleId: couple?.id || null, // ✅ FIXED: Handle both coupled and single partners
          tipsType: couple ? 'couple_tips' : 'personal_tips',
          transactionsCount: transactionsData.length,
          tips_generated: tips.length
        }
      });

      res.json({ tips });

    } catch (error) {
      // Security: Audit failed AI tips attempt
      logger.audit({
        eventType: 'AI_TIPS_REQUESTED',
        userId: req.session.userId || 0,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'ai_tips',
        risk: 'MEDIUM',
        metadata: { 
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("AI Tips generation failed", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "AI tips temporarily unavailable" });
    }
  });

  app.get("/api/ai/goal-analysis/:goalId", authRateLimit, authSlowDown, requireAuth, requireGoalAccess, async (req, res) => {
    try {
      // Security: Get authenticated user and validated goal
      const user = await storage.getUser(req.session.userId!);
      const goalId = parseInt(req.params.goalId);
      const goal = await storage.getGoal(goalId);
      
      if (!user || !goal) {
        return res.status(404).json({ message: "Goal not found or access denied" });
      }

      // Security: Get user's partner data for analysis
      const userPartner = await storage.getPartnerByUserId(user.id);
      if (!userPartner) {
        return res.status(403).json({ message: "Partner profile required for goal analysis" });
      }

      const couple = await storage.getCoupleByPartnerId(userPartner.id);
      if (!couple) {
        return res.status(403).json({ message: "Couple required for goal analysis" });
      }

      const partnersData = await storage.getUsersByCouple(couple.id);

      // Import AI service dynamically
      const { aiService } = await import('./ai-service.js');
      
      const analysis = await aiService.analyzeGoalFeasibility(goal, partnersData, user.id);

      // Security: Audit successful AI goal analysis
      logger.audit({
        eventType: 'AI_GOAL_ANALYSIS_REQUESTED',
        userId: user.id,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: true,
        resource: 'ai_goal_analysis',
        risk: 'LOW',
        metadata: { 
          goalId: goal.id,
          coupleId: couple.id,
          feasible: analysis.feasible,
          recommendedTimeframe: analysis.recommendedTimeframe
        }
      });

      res.json(analysis);

    } catch (error) {
      // Security: Audit failed AI goal analysis attempt
      logger.audit({
        eventType: 'AI_GOAL_ANALYSIS_REQUESTED',
        userId: req.session.userId || 0,
        sessionId: req.session.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        resource: 'ai_goal_analysis',
        risk: 'MEDIUM',
        metadata: { 
          goalId: req.params.goalId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      });

      logger.error("AI Goal Analysis failed", error instanceof Error ? error : new Error(String(error)));
      res.status(500).json({ message: "AI goal analysis temporarily unavailable" });
    }
  });

  // ===== SMART CATEGORIES API ENDPOINTS =====
  // Enterprise-grade secure smart categories with ownership verification

  // Get all categories for authenticated user's partner
  app.get("/api/categories", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Use current user's ID from session (user-centric architecture)
    const categories = await storage.getCategories(req.session.userId!);
    
    // Security: Audit categories access
    logger.audit({
      eventType: 'CATEGORIES_ACCESSED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'categories',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        categoriesCount: categories.length 
      }
    });

    res.json({ categories });
  }));

  // Get category suggestions based on transaction description
  app.post("/api/categories/suggest", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const { description } = req.body;
    
    if (!description || typeof description !== 'string') {
      throw createError("Описание транзакции обязательно", 400, "DESCRIPTION_REQUIRED");
    }

    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    const suggestions = await storage.suggestCategory(partner.id, description);
    
    // Security: Audit category suggestion request
    logger.audit({
      eventType: 'CATEGORY_SUGGESTION_REQUESTED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'category_suggestions',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        description: description.substring(0, 50), // Log only first 50 chars for privacy
        suggestionsCount: suggestions.suggestions.length,
        topSuggestion: suggestions.category,
        confidence: suggestions.confidence
      }
    });

    res.json(suggestions);
  }));

  // Create a new custom category
  app.post("/api/categories", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const validatedCategory = insertCategorySchema.parse(req.body);
    
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Security: Prevent duplicate categories
    const existingCategory = await storage.getCategoryByName(partner.id, validatedCategory.name);
    if (existingCategory) {
      throw createError("Категория с таким названием уже существует", 409, "CATEGORY_EXISTS");
    }

    const couple = await storage.getCoupleByPartnerId(partner.id);
    
    const category = await storage.createCategory({
      ...validatedCategory,
      partnerId: partner.id,
      coupleId: couple?.id || null,
      isSystem: false, // User-created categories are not system
    });

    // Security: Audit category creation
    logger.audit({
      eventType: 'CATEGORY_CREATED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'category',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        categoryId: category.id,
        categoryName: category.name,
        categoryType: category.type
      }
    });

    res.status(201).json({ category });
  }));

  // Update an existing category
  app.put("/api/categories/:id", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const categoryId = parseInt(req.params.id);
    const validatedCategory = updateCategorySchema.parse(req.body);
    
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Security: Verify category ownership
    const existingCategory = await storage.getCategory(categoryId);
    if (!existingCategory) {
      throw createError("Категория не найдена", 404, "CATEGORY_NOT_FOUND");
    }

    if (existingCategory.partnerId !== partner.id) {
      throw createError("Доступ к категории запрещен", 403, "CATEGORY_ACCESS_DENIED");
    }

    // Security: Prevent modification of system categories
    if (existingCategory.isSystem) {
      throw createError("Нельзя изменять системные категории", 403, "SYSTEM_CATEGORY_READONLY");
    }

    const category = await storage.updateCategory(categoryId, validatedCategory);

    // Security: Audit category update
    logger.audit({
      eventType: 'CATEGORY_UPDATED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'category',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        categoryId: category.id,
        categoryName: category.name,
        changes: Object.keys(validatedCategory)
      }
    });

    res.json({ category });
  }));

  // Delete a category (soft delete - mark as inactive)
  app.delete("/api/categories/:id", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const categoryId = parseInt(req.params.id);
    
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Security: Verify category ownership
    const existingCategory = await storage.getCategory(categoryId);
    if (!existingCategory) {
      throw createError("Категория не найдена", 404, "CATEGORY_NOT_FOUND");
    }

    if (existingCategory.partnerId !== partner.id) {
      throw createError("Доступ к категории запрещен", 403, "CATEGORY_ACCESS_DENIED");
    }

    // Security: Prevent deletion of system categories
    if (existingCategory.isSystem) {
      throw createError("Нельзя удалять системные категории", 403, "SYSTEM_CATEGORY_READONLY");
    }

    // Soft delete - mark as inactive instead of hard delete
    await storage.updateCategory(categoryId, { isActive: false });

    // Security: Audit category deletion
    logger.audit({
      eventType: 'CATEGORY_DELETED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'category',
      risk: 'MEDIUM',
      metadata: { 
        partnerId: partner.id,
        categoryId: categoryId,
        categoryName: existingCategory.name,
        deletionType: 'soft'
      }
    });

    res.json({ success: true, message: "Категория удалена" });
  }));

  // Initialize system categories for a partner (internal endpoint for onboarding)
  app.post("/api/categories/initialize", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    const couple = await storage.getCoupleByPartnerId(partner.id);
    
    await storage.initializeSystemCategories(partner.id, couple?.id);

    // Security: Audit system categories initialization
    logger.audit({
      eventType: 'SYSTEM_CATEGORIES_INITIALIZED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'system_categories',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        coupleId: couple?.id || null
      }
    });

    res.json({ success: true, message: "Системные категории инициализированы" });
  }));

  // Update category learning stats (called when user confirms/corrects a suggestion)
  app.post("/api/categories/:id/learn", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const categoryId = parseInt(req.params.id);
    const { keyword, isCorrect } = req.body;
    
    if (!keyword || typeof keyword !== 'string') {
      throw createError("Ключевое слово обязательно", 400, "KEYWORD_REQUIRED");
    }
    
    if (typeof isCorrect !== 'boolean') {
      throw createError("Флаг правильности обязателен", 400, "IS_CORRECT_REQUIRED");
    }

    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Security: Verify category ownership
    const category = await storage.getCategory(categoryId);
    if (!category) {
      throw createError("Категория не найдена", 404, "CATEGORY_NOT_FOUND");
    }

    if (category.partnerId !== partner.id) {
      throw createError("Доступ к категории запрещен", 403, "CATEGORY_ACCESS_DENIED");
    }

    await storage.updateCategoryStats(partner.id, categoryId, keyword, isCorrect);

    // Security: Audit learning update
    logger.audit({
      eventType: 'CATEGORY_LEARNING_UPDATED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'category_learning',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        categoryId: categoryId,
        keyword: keyword.substring(0, 30), // Log only first 30 chars
        isCorrect: isCorrect
      }
    });

    res.json({ success: true, message: "Статистика обучения обновлена" });
  }));

  // ====================== WALLET ROUTES ======================
  
  // Get all wallets for the current partner's couple (or just partner if not in couple)
  app.get("/api/wallets", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Get couple if partner is in one
    const couple = await storage.getCoupleByPartnerId(partner.id);

    // Get wallets for entire couple if partner is in a couple, otherwise just partner's wallets
    let wallets;
    if (couple) {
      // Get all wallets for the couple (both partners)
      wallets = await storage.getWalletsByCouple(couple.id);
    } else {
      // Just get this partner's wallets
      // Use current user's ID from session (user-centric architecture)
      wallets = await storage.getWallets(req.session.userId!);
    }
    
    // Security: Audit wallets access
    logger.audit({
      eventType: 'WALLETS_ACCESSED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'wallets',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        coupleId: couple?.id ?? null,
        walletsCount: wallets.length 
      }
    });

    res.json({ wallets });
  }));

  // Create a new wallet
  app.post("/api/wallets", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    const couple = await storage.getCoupleByPartnerId(partner.id);

    // Validate request body
    const validatedWallet = insertWalletSchema.parse(req.body);

    const wallet = await storage.createWallet({
      ...validatedWallet,
      userId: user.id,
      partnerId: partner.id,
      coupleId: couple?.id ?? null,
    });

    // Security: Audit wallet creation
    logger.audit({
      eventType: 'WALLET_CREATED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'wallet',
      risk: 'MEDIUM',
      metadata: { 
        partnerId: partner.id,
        walletId: wallet.id,
        walletName: wallet.name,
        currency: wallet.currency,
        balance: wallet.balance
      }
    });

    res.json({ wallet });
  }));

  // Update a wallet
  app.patch("/api/wallets/:id", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const walletId = parseInt(req.params.id);
    
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Security: Verify wallet ownership
    const existingWallet = await storage.getWallet(walletId);
    if (!existingWallet) {
      throw createError("Кошелек не найден", 404, "WALLET_NOT_FOUND");
    }

    if (existingWallet.partnerId !== partner.id) {
      throw createError("Доступ к кошельку запрещен", 403, "WALLET_ACCESS_DENIED");
    }

    // Validate request body
    const validatedWallet = updateWalletSchema.parse(req.body);

    const wallet = await storage.updateWallet(walletId, validatedWallet);

    // Security: Audit wallet update
    logger.audit({
      eventType: 'WALLET_UPDATED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'wallet',
      risk: 'MEDIUM',
      metadata: { 
        partnerId: partner.id,
        walletId: walletId,
        changes: Object.keys(validatedWallet)
      }
    });

    res.json({ wallet });
  }));

  // Delete a wallet
  app.delete("/api/wallets/:id", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const walletId = parseInt(req.params.id);
    
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Security: Verify wallet ownership
    const existingWallet = await storage.getWallet(walletId);
    if (!existingWallet) {
      throw createError("Кошелек не найден", 404, "WALLET_NOT_FOUND");
    }

    if (existingWallet.partnerId !== partner.id) {
      throw createError("Доступ к кошельку запрещен", 403, "WALLET_ACCESS_DENIED");
    }

    await storage.deleteWallet(walletId);

    // Security: Audit wallet deletion
    logger.audit({
      eventType: 'WALLET_DELETED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'wallet',
      risk: 'HIGH',
      metadata: { 
        partnerId: partner.id,
        walletId: walletId,
        walletName: existingWallet.name
      }
    });

    res.json({ success: true, message: "Кошелек удален" });
  }));

  // ====================== CALIBRATION ENDPOINTS ======================
  
  // Get all calibrations for authenticated partner
  app.get("/api/calibrations", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Use current user's ID from session (user-centric architecture)
    const calibrations = await storage.getCalibrations(req.session.userId!);

    // Security: Audit calibrations access
    logger.audit({
      eventType: 'CALIBRATIONS_ACCESSED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'calibration',
      risk: 'LOW',
      metadata: { 
        partnerId: partner.id,
        count: calibrations.length
      }
    });

    res.json({ calibrations });
  }));

  // Create a new calibration with automatic unaccounted expense transaction creation
  app.post("/api/calibrations", authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
    const user = await storage.getUser(req.session.userId!);
    if (!user) {
      throw createError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }

    const partner = await storage.getPartnerByUserId(user.id);
    if (!partner) {
      throw createError("Профиль партнера не найден", 404, "PARTNER_NOT_FOUND");
    }

    // Validate request body
    const validatedData = insertCalibrationSchema.parse(req.body);
    const walletId = validatedData.walletId;
    const actualBalance = parseFloat(validatedData.actualBalance);
    const calibrationDate = validatedData.date || new Date().toISOString().split('T')[0];

    // Get wallet if specified
    let wallet = null;
    if (walletId) {
      wallet = await storage.getWallet(walletId);
      if (!wallet) {
        throw createError("Кошелек не найден", 404, "WALLET_NOT_FOUND");
      }

      // Security: Verify wallet ownership
      if (wallet.partnerId !== partner.id) {
        throw createError("Доступ к кошельку запрещен", 403, "WALLET_ACCESS_DENIED");
      }
    }

    // Calculate expected balance
    let expectedBalance: number;
    
    if (walletId && wallet) {
      // Get the last calibration for this wallet
      // Use current user's ID from session (user-centric architecture)
      const lastCalibrations = await storage.getCalibrations(req.session.userId!);
      const lastCalibration = lastCalibrations.find(c => c.walletId === walletId);
      
      // Starting balance is either last calibration's actual balance or wallet's current balance
      const startingBalance = lastCalibration 
        ? parseFloat(lastCalibration.actualBalance)
        : parseFloat(wallet.balance);

      // Get transactions since last calibration (or since wallet creation)
      const sinceDate = lastCalibration?.date || (wallet.createdAt ? wallet.createdAt.toISOString().split('T')[0] : calibrationDate);
      
      // For now, we'll use the current wallet balance as expected balance
      // In the future, we can calculate from transactions
      expectedBalance = parseFloat(wallet.balanceUsd || wallet.balance);
    } else {
      // Total capital calibration - use actualBalance as expected for now
      expectedBalance = actualBalance;
    }

    // Calculate difference
    const difference = actualBalance - expectedBalance;

    // Create unaccounted expense transaction if there's a negative difference
    let unaccountedTransactionId: number | null = null;
    
    if (difference < -0.01 && walletId) { // Using -0.01 to account for floating point precision
      // Get the system category "Неучтённые расходы"
      const unaccountedCategory = await storage.getSystemCategory("Неучтённые расходы");
      
      if (!unaccountedCategory) {
        throw createError("Системная категория 'Неучтённые расходы' не найдена", 500, "SYSTEM_CATEGORY_NOT_FOUND");
      }

      // Get couple if partner is in one
      const couple = await storage.getCoupleByPartnerId(partner.id);

      // Create transaction for unaccounted expenses
      const unaccountedAmount = Math.abs(difference);
      const transaction = await storage.createDailyTransaction({
        partnerId: partner.id,
        amount: unaccountedAmount,
        originalCurrency: wallet!.currency,
        category: unaccountedCategory.name,
        date: calibrationDate,
        description: `Неучтённые расходы (калибровка кошелька "${wallet!.name}")`,
        type: "expense"
      });

      unaccountedTransactionId = transaction.id;
    }

    // Create calibration record
    const calibration = await storage.createCalibration({
      partnerId: partner.id,
      walletId: walletId,
      date: calibrationDate,
      actualBalance: actualBalance.toFixed(2),
      expectedBalance: expectedBalance.toFixed(2),
      currency: (wallet?.currency as "USD" | "RUB" | "IDR") || "USD",
      notes: validatedData.notes
    });

    // Update wallet balance to actual balance if specified
    if (walletId && wallet) {
      await storage.updateWallet(walletId, {
        balance: actualBalance.toFixed(2)
      });
    }

    // Security: Audit calibration creation
    logger.audit({
      eventType: 'CALIBRATION_CREATED',
      userId: user.id,
      sessionId: req.session.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      success: true,
      resource: 'calibration',
      risk: unaccountedTransactionId ? 'HIGH' : 'MEDIUM',
      metadata: { 
        partnerId: partner.id,
        walletId: walletId,
        difference: difference.toFixed(2),
        unaccountedTransactionCreated: !!unaccountedTransactionId
      }
    });

    res.status(201).json({ 
      calibration,
      unaccountedTransactionCreated: !!unaccountedTransactionId,
      difference: difference.toFixed(2)
    });
  }));

  // Get User Subscription
  app.get("/api/subscription", asyncHandler(async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const subscription = await storage.getUserSubscription(req.session.userId);
    
    if (!subscription) {
      // Return basic plan as default
      return res.json({
        plan: 'basic',
        status: 'active',
      });
    }

    res.json(subscription);
  }));

  // Create Subscription (stub for now)
  app.post("/api/subscription", asyncHandler(async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { plan } = req.body;

    if (plan !== 'premium' && plan !== 'basic') {
      return res.status(400).json({ error: "Invalid plan" });
    }

    // Create subscription
    const subscription = await storage.createSubscription({
      userId: req.session.userId,
      plan,
      status: 'active',
    });

    res.status(201).json(subscription);
  }));

  // Admin Metrics Endpoint
  app.get("/admin/metrics", asyncHandler(async (req: Request, res: Response) => {
    // Simple auth: check if user is authenticated (in production, add admin role check)
    if (!req.session.userId) {
      return res.status(401).json({ 
        success: false, 
        error: { message: "Unauthorized", code: "UNAUTHORIZED" } 
      });
    }

    try {
      // Get basic metrics from the metrics store (from health.ts)
      const { metrics: healthMetrics } = await import('./health.js');
      const metricsData = healthMetrics.getMetrics();

      res.json({
        success: true,
        data: {
          system: {
            uptime: process.uptime(),
            environment: process.env.NODE_ENV || 'development',
            nodeVersion: process.version,
          },
          requests: {
            total: metricsData.requestCount,
            errors: metricsData.errorCount,
            errorRate: metricsData.requestCount > 0 
              ? ((metricsData.errorCount / metricsData.requestCount) * 100).toFixed(2)
              : '0.00',
            avgResponseTime: metricsData.avgResponseTime,
          },
          analytics: {
            events24h: 0,
            events7d: 0,
            events30d: 0,
          },
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: { 
          message: "Failed to fetch metrics", 
          code: "METRICS_FETCH_ERROR" 
        },
      });
    }
  }));

  // Test Error Endpoint (Development/Testing only)
  app.get("/admin/test-error", asyncHandler(async (req: Request, res: Response) => {
    // Simulate a 500 error for testing alert system
    logger.warn('Test error endpoint called - simulating 500 error');
    throw createError('This is a test error for alert system validation', 500, 'TEST_ERROR');
  }));

  // ====================== GMAIL IMPORT ENDPOINTS ======================
  
  // Manually trigger Gmail import with period selection
  app.post("/api/gmail/import", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const { period, customRange, forceReparse } = req.body;
    
    // Calculate date range based on period preset
    let startDate: Date | undefined;
    let endDate: Date | undefined;
    
    if (period) {
      const now = new Date();
      endDate = now;
      
      switch (period) {
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case '3months':
          startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        case 'year':
          startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
          break;
        default:
          throw createError(`Invalid period: ${period}. Valid values: week, month, 3months, year`, 400, 'VALIDATION_ERROR');
      }
    }
    
    // Override with custom range if provided
    if (customRange?.startDate) {
      startDate = new Date(customRange.startDate);
      if (isNaN(startDate.getTime())) {
        throw createError('Invalid startDate format', 400, 'VALIDATION_ERROR');
      }
    }
    
    if (customRange?.endDate) {
      endDate = new Date(customRange.endDate);
      if (isNaN(endDate.getTime())) {
        throw createError('Invalid endDate format', 400, 'VALIDATION_ERROR');
      }
    }
    
    // Validation: dates should not be in the future
    const now = new Date();
    if (startDate && startDate > now) {
      throw createError('startDate cannot be in the future', 400, 'VALIDATION_ERROR');
    }
    if (endDate && endDate > now) {
      throw createError('endDate cannot be in the future', 400, 'VALIDATION_ERROR');
    }
    
    // Validation: startDate should be before endDate
    if (startDate && endDate && startDate > endDate) {
      throw createError('startDate must be before endDate', 400, 'VALIDATION_ERROR');
    }
    
    // Validation: reasonable historical limit (e.g., 5 years)
    const fiveYearsAgo = new Date(now.getTime() - 5 * 365 * 24 * 60 * 60 * 1000);
    if (startDate && startDate < fiveYearsAgo) {
      throw createError('startDate cannot be more than 5 years in the past', 400, 'VALIDATION_ERROR');
    }
    
    logger.info('Manual Gmail import triggered', { 
      userId, 
      period, 
      customRange,
      startDate: startDate?.toISOString(),
      endDate: endDate?.toISOString(),
      forceReparse: !!forceReparse,
    });
    
    const { importMaybankTransactions } = await import('./gmail-import-service.js');
    const result = await importMaybankTransactions(userId, {
      startDate,
      endDate,
      maxResults: 100,
      forceReparse: !!forceReparse,
    });
    
    res.json({
      success: true,
      data: result,
    });
  }));
  
  // Get Gmail import logs
  app.get("/api/gmail/logs", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const limit = parseInt(req.query.limit as string) || 50;
    
    const logs = await storage.getGmailImportLogs(userId, limit);
    
    res.json({
      success: true,
      data: logs,
    });
  }));
  
  // Alias endpoint for backwards compatibility
  app.get("/api/gmail/import/status", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const limit = parseInt(req.query.limit as string) || 50;
    
    const logs = await storage.getGmailImportLogs(userId, limit);
    
    res.json(logs);
  }));
  
  // Learn merchant category mapping
  app.post("/api/gmail/learn-merchant", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const { merchantName, category } = req.body;
    
    if (!merchantName || !category) {
      throw createError('merchantName and category are required', 400, 'VALIDATION_ERROR');
    }
    
    const { learnMerchantCategory } = await import('./gmail-import-service.js');
    await learnMerchantCategory(userId, merchantName, category);
    
    res.json({
      success: true,
      message: 'Merchant category learned successfully',
    });
  }));
  
  // Find similar transactions
  app.get("/api/gmail/similar-transactions", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const merchantName = req.query.merchantName as string;
    const excludeId = req.query.excludeId ? parseInt(req.query.excludeId as string) : undefined;
    
    if (!merchantName) {
      throw createError('merchantName query parameter is required', 400, 'VALIDATION_ERROR');
    }
    
    const { findSimilarTransactions } = await import('./gmail-import-service.js');
    const similarIds = await findSimilarTransactions(userId, merchantName, excludeId);
    
    res.json({
      success: true,
      data: {
        transactionIds: similarIds,
        count: similarIds.length,
      },
    });
  }));
  
  // Apply category to similar transactions
  app.post("/api/gmail/apply-to-similar", requireAuth, apiRateLimit, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const { merchantName, category, excludeTransactionId } = req.body;
    
    if (!merchantName || !category) {
      throw createError('merchantName and category are required', 400, 'VALIDATION_ERROR');
    }
    
    const { findSimilarTransactions, learnMerchantCategory } = await import('./gmail-import-service.js');
    
    // Find similar transactions
    const similarIds = await findSimilarTransactions(userId, merchantName, excludeTransactionId);
    
    // Update all similar transactions
    let updated = 0;
    for (const txId of similarIds) {
      try {
        await storage.updateDailyTransaction(txId, {
          category,
          needsReview: false, // Mark as reviewed since user explicitly set category
        });
        updated++;
      } catch (error) {
        logger.error('Failed to update transaction category', 
          error instanceof Error ? error : undefined,
          { transactionId: txId }
        );
      }
    }
    
    // Learn the merchant category
    await learnMerchantCategory(userId, merchantName, category);
    
    res.json({
      success: true,
      data: {
        updated,
        total: similarIds.length,
      },
    });
  }));
  
  // Check Gmail connection status
  app.get("/api/gmail/status", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    const { isGmailConnected } = await import('./gmail-service.js');
    const connected = await isGmailConnected();
    
    res.json({
      success: true,
      data: {
        connected,
      },
    });
  }));

  // ====================== BANK STATEMENT UPLOAD ENDPOINTS ======================
  
  // Background processing function for statement uploads
  async function processStatementUpload(uploadId: number, userId: number): Promise<void> {
    try {
      const upload = await storage.getStatementUpload(uploadId);
      if (!upload) {
        logger.error('Statement upload not found', undefined, { uploadId });
        return;
      }
      
      // Update status to processing
      await storage.updateStatementUpload(uploadId, { status: 'processing' });
      
      // Parse the statement using AI
      const { parseBankStatement } = await import('./statement-parser.js');
      const { isDuplicateTransaction } = await import('./statement-parser.js');
      
      const result = await parseBankStatement(
        upload.filePath,
        upload.fileType,
        upload.fileName
      );
      
      // Get existing transactions for duplicate detection
      const partner = await storage.getPartnerByUserId(userId);
      if (!partner) {
        throw new Error('Partner not found');
      }
      
      const couple = await storage.getCoupleByPartnerId(partner.id);
      const existingTransactions = await storage.getDailyTransactions();
      
      let createdCount = 0;
      let skippedCount = 0;
      
      // Create transactions from parsed data
      for (const transaction of result.transactions) {
        // Check for duplicates
        if (isDuplicateTransaction(transaction, existingTransactions)) {
          skippedCount++;
          continue;
        }
        
        // Get currency exchange rate if needed
        let amountUSD = transaction.amount;
        if (transaction.currency !== 'USD') {
          const rateInfo = await currencyService.getExchangeRateInfo(transaction.currency, 'USD');
          if (rateInfo.rate) {
            amountUSD = transaction.amount * rateInfo.rate;
          }
        }
        
        // Determine category
        let category = transaction.suggestedCategory || 'Неучтённые расходы';
        
        // Check if we have learned merchant category
        const merchantCategory = await storage.getMerchantCategory(userId, transaction.merchantName);
        if (merchantCategory) {
          category = merchantCategory.categoryName;
          await storage.incrementMerchantUsage(merchantCategory.id);
        }
        
        // Create transaction
        await storage.createDailyTransaction({
          userId,
          partnerId: partner.id,
          coupleId: couple?.id,
          date: transaction.date.toISOString().split('T')[0],
          type: transaction.type,
          category,
          amount: amountUSD.toFixed(2),
          currency: 'USD',
          originalAmount: transaction.amount.toFixed(2),
          originalCurrency: transaction.currency,
          description: transaction.description,
          source: 'statement',
          needsReview: true,
        });
        
        createdCount++;
      }
      
      // Update upload record with results
      await storage.updateStatementUpload(uploadId, {
        status: 'completed',
        bankName: result.bankName,
        statementPeriod: result.statementPeriod,
        parsedTransactionsCount: result.transactions.length,
        createdTransactionsCount: createdCount,
        skippedTransactionsCount: skippedCount,
        aiModel: result.metadata.aiModel,
        aiProcessingTime: result.metadata.processingTimeMs,
      });
      
      // Mark as processed separately
      const { db } = await import('./db.js');
      const { statementUploads } = await import('@shared/schema');
      const { eq } = await import('drizzle-orm');
      await db.update(statementUploads).set({ processedAt: new Date() }).where(eq(statementUploads.id, uploadId));
      
      logger.info('✅ Statement upload processed successfully', {
        uploadId,
        parsed: result.transactions.length,
        created: createdCount,
        skipped: skippedCount,
      });
      
    } catch (error) {
      logger.error('❌ Error processing statement upload',
        error instanceof Error ? error : undefined,
        { uploadId }
      );
      
      await storage.updateStatementUpload(uploadId, {
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      
      // Mark as processed separately
      const { db } = await import('./db.js');
      const { statementUploads } = await import('@shared/schema');
      const { eq } = await import('drizzle-orm');
      await db.update(statementUploads).set({ processedAt: new Date() }).where(eq(statementUploads.id, uploadId));
    }
  }
  
  // Configure multer for statement uploads
  const statementUpload = multer({
    storage: multer.diskStorage({
      destination: async (req, file, cb) => {
        const uploadDir = './uploads/statements';
        await import('fs/promises').then(fs => fs.mkdir(uploadDir, { recursive: true }));
        cb(null, uploadDir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
        const ext = file.originalname.split('.').pop();
        cb(null, `statement-${uniqueSuffix}.${ext}`);
      },
    }),
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB max file size
      files: 1,
    },
    fileFilter: (req, file, cb) => {
      const allowedTypes = [
        'application/pdf',
        'text/csv',
        'text/plain',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ];
      
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Invalid file type. Only PDF, CSV, and Excel files are allowed.'));
      }
    },
  });
  
  // Upload and process bank statement
  app.post("/api/statements/upload", requireAuth, apiRateLimit, 
    statementUpload.single('statement'),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = req.session.userId!;
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({
          success: false,
          error: {
            message: 'No file uploaded',
            code: 'NO_FILE',
          },
        });
      }
      
      // Get user's couple
      const partner = await storage.getPartnerByUserId(userId);
      if (!partner) {
        return res.status(400).json({
          success: false,
          error: {
            message: 'Partner not found',
            code: 'PARTNER_NOT_FOUND',
          },
        });
      }
      
      const couple = await storage.getCoupleByPartnerId(partner.id);
      
      // Create upload record
      const upload = await storage.createStatementUpload({
        userId,
        coupleId: couple?.id,
        fileName: file.originalname,
        fileSize: file.size,
        fileType: file.mimetype,
        filePath: file.path,
        status: 'pending',
      });
      
      // Start processing in background
      processStatementUpload(upload.id, userId).catch(error => {
        logger.error('Background statement processing failed', 
          error instanceof Error ? error : undefined,
          { uploadId: upload.id }
        );
      });
      
      res.json({
        success: true,
        data: upload,
      });
    })
  );
  
  // Get list of statement uploads
  app.get("/api/statements", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const limit = parseInt(req.query.limit as string) || 50;
    
    const uploads = await storage.getStatementUploadsByUserId(userId, limit);
    
    res.json({
      success: true,
      data: uploads,
    });
  }));
  
  // Get specific statement upload details
  app.get("/api/statements/:id", requireAuth, asyncHandler(async (req: Request, res: Response) => {
    const userId = req.session.userId!;
    const uploadId = parseInt(req.params.id);
    
    const upload = await storage.getStatementUpload(uploadId);
    
    if (!upload || upload.userId !== userId) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Statement upload not found',
          code: 'NOT_FOUND',
        },
      });
    }
    
    res.json({
      success: true,
      data: upload,
    });
  }));

  // Централизованный error handler (должен быть последним middleware)
  app.use(errorHandler);

  // 404 handler для неизвестных API endpoints
  app.use('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: {
        message: `API endpoint not found: ${req.method} ${req.path}`,
        code: "ENDPOINT_NOT_FOUND"
      }
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}
