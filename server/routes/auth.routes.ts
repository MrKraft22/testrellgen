/**
 * Authentication Routes
 * Handles: register, login, logout, password reset, Telegram auth
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import { legacyStorage } from '../storage.legacy.js'; // TODO: Migrate to PasswordResetRepository
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { logger } from '../logger.js';
import { authRateLimit, authSlowDown } from '../rate-limiter.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { insertUserSchema, updateOnboardingSchema } from '@shared/schema';
import { notificationService } from '../notification-service.js';

const router = Router();

// Async handler wrapper
function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

// Password validation
function validatePasswordStrength(password: string): {
  isValid: boolean;
  message: string;
  missingRequirements: string[];
} {
  const missingRequirements = [];

  if (password.length < 8) {
    missingRequirements.push("Минимум 8 символов");
  }
  if (!/[A-Z]/.test(password)) {
    missingRequirements.push("Одна заглавная буква");
  }
  if (!/[a-z]/.test(password)) {
    missingRequirements.push("Одна строчная буква");
  }
  if (!/\d/.test(password)) {
    missingRequirements.push("Одна цифра");
  }

  return {
    isValid: missingRequirements.length === 0,
    message: missingRequirements.length > 0
      ? `Пароль должен содержать: ${missingRequirements.join(', ')}`
      : 'Пароль соответствует требованиям',
    missingRequirements
  };
}

/**
 * POST /api/auth/register
 * Register new user
 */
router.post('/register', authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
  const { email, password, name } = req.body;
  
  // Validation
  if (!email || !password || !name) {
    return res.status(400).json({
      error: 'Missing required fields',
      message: 'Email, password и name обязательны'
    });
  }

  // Validate password strength
  const passwordValidation = validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    return res.status(400).json({
      error: 'Weak password',
      message: passwordValidation.message,
      missingRequirements: passwordValidation.missingRequirements
    });
  }

  // Check if user exists
  const existingUser = await repositories.users.findByEmail(email);
  if (existingUser) {
    return res.status(409).json({
      error: 'User already exists',
      message: 'Пользователь с таким email уже зарегистрирован'
    });
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 12);
  
  // Generate auth token for Telegram
  const authToken = crypto.randomBytes(32).toString('hex');

  // Create user
  const user = await repositories.users.create({
    email,
    passwordHash,
    name,
    authToken,
  } as any);

  // Create session
  req.session.userId = user.id;

  logger.info('User registered', {
    userId: user.id,
    email: user.email
  });

  res.status(201).json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    message: 'Регистрация прошла успешно'
  });
}));

/**
 * POST /api/auth/login
 * User login
 */
router.post('/login', authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({
      error: 'Missing credentials',
      message: 'Email и password обязательны'
    });
  }

  const user = await repositories.users.findByEmail(email);
  if (!user) {
    return res.status(401).json({
      error: 'Invalid credentials',
      message: 'Неверный email или пароль'
    });
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    return res.status(401).json({
      error: 'Invalid credentials',
      message: 'Неверный email или пароль'
    });
  }

  // Create session
  req.session.userId = user.id;

  logger.info('User logged in', {
    userId: user.id,
    email: user.email
  });

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    message: 'Вход выполнен успешно'
  });
}));

/**
 * POST /api/auth/logout
 * User logout
 */
router.post('/logout', authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
  const userId = req.session.userId;
  const sessionId = req.session.id;

  if (userId) {
    logger.info('User logged out', {
      userId,
      sessionId
    });
  }

  req.session.destroy((err) => {
    if (err) {
      logger.error('Session destruction failed', err);
      return res.status(500).json({
        error: 'Logout failed',
        message: 'Не удалось выйти из системы'
      });
    }

    res.clearCookie('connect.sid');
    res.json({ message: 'Выход выполнен успешно' });
  });
}));

/**
 * POST /api/auth/request-password-reset
 * Request password reset
 */
router.post('/request-password-reset', authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email || typeof email !== 'string') {
    return res.status(400).json({
      error: 'Invalid email',
      message: 'Email обязателен'
    });
  }

  const user = await repositories.users.findByEmail(email);
  if (!user) {
    // Security: Don't reveal if email exists
    return res.json({
      message: 'Если пользователь с таким email существует, инструкции отправлены'
    });
  }

  // Generate reset token
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 3600000); // 1 hour

  // TODO: Create password reset token repository
  // For now, using storage directly - need PasswordResetRepository
  await legacyStorage.createPasswordResetToken({
    userId: user.id,
    token,
    expiresAt,
    requestIp: req.ip || 'unknown',
  });

  // TODO: Send reset email via notification service
  // await notificationService.sendPasswordResetEmail(user.email, token);
  logger.info('Password reset token created (email sending not implemented)', {
    userId: user.id
  });

  logger.info('Password reset requested', {
    userId: user.id,
    email: user.email
  });

  res.json({
    message: 'Если пользователь с таким email существует, инструкции отправлены'
  });
}));

/**
 * POST /api/auth/reset-password
 * Reset password with token
 */
router.post('/reset-password', authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    return res.status(400).json({
      error: 'Missing required fields',
      message: 'Token и новый пароль обязательны'
    });
  }

  // Validate password strength
  const passwordValidation = validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    return res.status(400).json({
      error: 'Weak password',
      message: passwordValidation.message,
      missingRequirements: passwordValidation.missingRequirements
    });
  }

  // Get token
  const resetToken = await legacyStorage.getPasswordResetToken(token);
  if (!resetToken) {
    return res.status(400).json({
      error: 'Invalid token',
      message: 'Неверный или устаревший токен'
    });
  }

  if (resetToken.used) {
    return res.status(400).json({
      error: 'Token already used',
      message: 'Токен уже использован'
    });
  }

  if (resetToken.expiresAt < new Date()) {
    return res.status(400).json({
      error: 'Token expired',
      message: 'Токен истёк'
    });
  }

  // Hash new password
  const passwordHash = await bcrypt.hash(newPassword, 12);
  
  // Update password
  await repositories.users.update(resetToken.userId, { passwordHash });
  
  // Mark token as used
  await legacyStorage.markTokenAsUsed(token, req.ip);

  logger.info('Password reset completed', {
    userId: resetToken.userId
  });

  res.json({
    message: 'Пароль успешно изменён'
  });
}));

/**
 * DELETE /api/auth/account
 * Delete user account
 */
router.delete('/account', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;

  await repositories.users.delete(userId);

  req.session.destroy((err) => {
    if (err) {
      logger.error('Session destruction failed during account deletion', err);
    }
  });

  logger.info('User account deleted', { userId });

  res.json({
    message: 'Аккаунт успешно удалён'
  });
}));

/**
 * GET /api/auth/me
 * Get current user
 */
router.get('/me', asyncHandler(async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'Not authenticated'
    });
  }

  const user = await repositories.users.findById(req.session.userId!);
  if (!user) {
    return res.status(404).json({
      error: 'User not found',
      message: 'User account does not exist'
    });
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      isEmailVerified: user.isEmailVerified,
      hasSeenWelcomeTour: user.hasSeenWelcomeTour,
      hasSetupTelegram: user.hasSetupTelegram,
      hasCreatedFirstGoal: user.hasCreatedFirstGoal,
    }
  });
}));

/**
 * POST /api/auth/telegram
 * Telegram Mini App authentication
 */
router.post('/telegram', authRateLimit, authSlowDown, asyncHandler(async (req, res) => {
  const { initData } = req.body;
  
  if (!initData) {
    return res.status(400).json({
      error: 'Missing initData',
      message: 'Telegram initData required'
    });
  }

  // TODO: Validate Telegram initData signature
  // For now, trust the data from client
  const telegramId = initData.user?.id?.toString();
  
  if (!telegramId) {
    return res.status(400).json({
      error: 'Invalid initData',
      message: 'Telegram user ID not found'
    });
  }

  // Find user by Telegram ID
  let user = await repositories.users.findByTelegramId(telegramId);

  if (!user) {
    return res.status(404).json({
      error: 'User not found',
      message: 'Please link your Telegram account first',
      requiresLinking: true
    });
  }

  // Create session
  req.session.userId = user.id;

  logger.info('Telegram authentication successful', {
    userId: user.id,
    telegramId
  });

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    message: 'Telegram authentication successful'
  });
}));

/**
 * GET /api/auth/telegram-token
 * Get Telegram auth token for linking
 */
router.get('/telegram-token', authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
  const user = await repositories.users.findById(req.session.userId!);
  if (!user) {
    return res.status(404).json({
      error: 'User not found'
    });
  }

  res.json({
    authToken: user.authToken,
    deepLink: `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${user.authToken}`
  });
}));

/**
 * POST /api/auth/telegram-token/regenerate
 * Regenerate Telegram auth token
 */
router.post('/telegram-token/regenerate', authRateLimit, authSlowDown, requireAuth, asyncHandler(async (req, res) => {
  const user = await repositories.users.findById(req.session.userId!);
  if (!user) {
    return res.status(404).json({
      error: 'User not found'
    });
  }

  // Generate new token
  const newAuthToken = crypto.randomBytes(32).toString('hex');
  
  await repositories.users.update(user.id, {
    authToken: newAuthToken
  });

  logger.info('Telegram auth token regenerated', {
    userId: user.id
  });

  res.json({
    authToken: newAuthToken,
    deepLink: `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${newAuthToken}`,
    message: 'Token regenerated successfully'
  });
}));

/**
 * GET /api/onboarding/status
 * Get onboarding status
 */
router.get('/onboarding/status', requireAuth, asyncHandler(async (req, res) => {
  const user = await repositories.users.findById(req.session.userId!);
  
  res.json({
    hasSeenWelcomeTour: user?.hasSeenWelcomeTour || false,
    hasSetupTelegram: user?.hasSetupTelegram || false,
    hasCreatedFirstGoal: user?.hasCreatedFirstGoal || false,
    onboardingCompletedAt: user?.onboardingCompletedAt || null
  });
}));

/**
 * PATCH /api/onboarding/update
 * Update onboarding status
 */
router.patch('/onboarding/update', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const validatedData = updateOnboardingSchema.parse(req.body);
  
  const updateData: any = {};
  if (validatedData.hasSeenWelcomeTour !== undefined) {
    updateData.hasSeenWelcomeTour = validatedData.hasSeenWelcomeTour;
  }
  if (validatedData.hasSetupTelegram !== undefined) {
    updateData.hasSetupTelegram = validatedData.hasSetupTelegram;
  }
  if (validatedData.hasCreatedFirstGoal !== undefined) {
    updateData.hasCreatedFirstGoal = validatedData.hasCreatedFirstGoal;
  }
  if (validatedData.completedAt) {
    updateData.onboardingCompletedAt = new Date(validatedData.completedAt);
  }
  
  await repositories.users.update(userId, updateData);
  
  res.json({
    message: 'Onboarding status updated',
    data: updateData
  });
}));

export default router;
