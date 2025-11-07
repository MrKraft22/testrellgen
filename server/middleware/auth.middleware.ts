/**
 * Middleware для авторизации и проверки прав доступа
 * Решает проблему дублирования кода авторизации в каждом эндпоинте
 */

import { Request, Response, NextFunction } from 'express';
import { storage } from '../storage.js';
import type { User, Partner, Couple } from '@shared/schema';

// Расширяем типы Express для типобезопасности
declare global {
  namespace Express {
    interface Request {
      userId?: number;
      user?: User;
      partner?: Partner;
      couple?: Couple;
      coupleId?: number;
    }
  }
}

/**
 * Проверяет, что пользователь авторизован
 * Добавляет userId в req для дальнейшего использования
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      }
    });
  }
  
  req.userId = userId;
  next();
}

/**
 * Проверяет авторизацию и загружает данные пользователя
 * Добавляет user в req
 */
export async function requireAuthWithUser(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      }
    });
  }
  
  const user = await storage.getUser(userId);
  if (!user) {
    return res.status(404).json({
      error: 'User not found',
      message: 'User account does not exist'
    });
  }
  
  req.userId = userId;
  req.user = user;
  next();
}

/**
 * DEPRECATED: Проверяет авторизацию и загружает partner
 * Используется для обратной совместимости
 * TODO: Мигрировать на requireAuthWithUser
 */
export async function requireAuthWithPartner(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      }
    });
  }
  
  const partner = await storage.getPartnerByUserId(userId);
  if (!partner) {
    return res.status(404).json({
      error: 'Partner not found',
      message: 'Partner profile does not exist'
    });
  }
  
  req.userId = userId;
  req.partner = partner;
  next();
}

/**
 * Проверяет авторизацию и загружает couple данные
 * Добавляет user, couple, coupleId в req
 */
export async function requireAuthWithCouple(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      }
    });
  }
  
  const user = await storage.getUser(userId);
  if (!user) {
    return res.status(404).json({
      error: 'User not found',
      message: 'User account does not exist'
    });
  }
  
  const couple = await storage.getCoupleByUserId(userId);
  if (!couple) {
    return res.status(404).json({
      error: 'Couple not found',
      message: 'You must be in a couple to access this resource'
    });
  }
  
  req.userId = userId;
  req.user = user;
  req.couple = couple;
  req.coupleId = couple.id;
  next();
}

/**
 * Опциональная авторизация - продолжает выполнение даже если пользователь не авторизован
 * Полезно для эндпоинтов которые могут работать с/без авторизации
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  
  if (userId) {
    const user = await storage.getUser(userId);
    if (user) {
      req.userId = userId;
      req.user = user;
    }
  }
  
  next();
}

/**
 * Проверяет, что пользователь является владельцем ресурса
 * Используется для защиты от несанкционированного доступа
 * 
 * @param resourceUserId - ID пользователя-владельца ресурса
 */
export function requireOwnership(resourceUserId: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userId = req.userId || req.session.userId;
    
    if (!userId) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }
    
    if (userId !== resourceUserId) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to access this resource'
      });
    }
    
    next();
  };
}

/**
 * Проверяет, что пользователь в той же couple что и ресурс
 * Используется для изоляции данных между парами
 * 
 * @param resourceCoupleId - ID пары-владельца ресурса
 */
export function requireCoupleAccess(resourceCoupleId: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.userId || req.session.userId;
    
    if (!userId) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }
    
    const couple = await storage.getCoupleByUserId(userId);
    if (!couple || couple.id !== resourceCoupleId) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You do not have permission to access this resource'
      });
    }
    
    next();
  };
}

/**
 * Проверяет email верификацию пользователя
 * Используется для эндпоинтов требующих подтверждённый email
 */
export async function requireEmailVerified(req: Request, res: Response, next: NextFunction) {
  const userId = req.userId || req.session.userId;
  
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      }
    });
  }
  
  const user = await storage.getUser(userId);
  if (!user) {
    return res.status(404).json({
      error: 'User not found'
    });
  }
  
  if (!user.isEmailVerified) {
    return res.status(403).json({
      error: 'Email verification required',
      message: 'Please verify your email address to access this feature'
    });
  }
  
  req.user = user;
  next();
}

/**
 * Проверяет подписку пользователя (premium tier)
 * Используется для premium функций
 */
export async function requirePremium(req: Request, res: Response, next: NextFunction) {
  const userId = req.userId || req.session.userId;
  
  if (!userId) {
    return res.status(401).json({
      success: false,
      error: {
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      }
    });
  }
  
  const settings = await storage.getUserSettings(userId);
  if (!settings || settings.tier !== 'advanced') {
    return res.status(403).json({
      error: 'Premium subscription required',
      message: 'This feature is only available for premium users'
    });
  }
  
  next();
}
