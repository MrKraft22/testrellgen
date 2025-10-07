import type { Request, Response, NextFunction } from 'express';
import { logger } from './logger';

/**
 * Environment Guard Middleware
 * Validates critical environment variables and logs warnings
 */
export function envGuard(req: Request, res: Response, next: NextFunction) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isProduction = process.env.NODE_ENV === 'production';

  // Critical checks
  if (!process.env.DATABASE_URL) {
    errors.push('DATABASE_URL is not set');
  }

  if (isProduction && !process.env.SESSION_SECRET) {
    errors.push('SESSION_SECRET is required in production');
  }

  // Warning checks
  if (!process.env.ANTHROPIC_API_KEY) {
    warnings.push('ANTHROPIC_API_KEY not set - AI features will be disabled');
  }

  if (!process.env.TELEGRAM_BOT_TOKEN) {
    warnings.push('TELEGRAM_BOT_TOKEN not set - Telegram bot will be disabled');
  }

  // Log warnings
  if (warnings.length > 0) {
    logger.warn('Environment warnings detected', { 
      warnings,
      environment: process.env.NODE_ENV 
    });
  }

  // Block on errors
  if (errors.length > 0) {
    const configError = new Error('Critical environment errors detected');
    logger.error('Critical environment errors detected', configError, { 
      errors,
      environment: process.env.NODE_ENV 
    });
    return res.status(500).json({ 
      error: 'Server configuration error',
      details: isProduction ? undefined : errors 
    });
  }

  next();
}

/**
 * Get environment information for debugging
 */
export function getEnvironmentInfo() {
  const databaseUrl = process.env.DATABASE_URL || '';
  
  // Extract database branch from Neon connection string
  // Format: postgres://user:pass@host/dbname?options
  let dbBranch = 'unknown';
  try {
    const url = new URL(databaseUrl);
    const endpoint = url.hostname.split('.')[0]; // Extract endpoint name
    // Neon format: ep-xxxxx-pooler.region.aws.neon.tech
    // The endpoint name often contains branch info
    if (endpoint.includes('pooler')) {
      dbBranch = endpoint.replace('-pooler', '');
    } else {
      dbBranch = endpoint;
    }
  } catch {
    dbBranch = 'parse-error';
  }

  return {
    environment: process.env.NODE_ENV || 'development',
    database_branch: dbBranch,
    git_sha: process.env.REPL_SLUG || process.env.GIT_SHA || 'unknown',
    version: process.env.npm_package_version || '1.0.0',
    replit_deployment: process.env.REPLIT_DEPLOYMENT === '1',
  };
}
