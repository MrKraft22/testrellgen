import type { Request, Response } from 'express';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;
      };
    }
  }
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

// Security: Audit event types for compliance and security monitoring
export type AuditEventType = 
  | 'USER_REGISTER' | 'USER_LOGIN' | 'USER_LOGIN_FAILED' | 'USER_LOGOUT' | 'USER_ACCOUNT_DELETE'
  | 'PASSWORD_RESET_REQUEST' | 'PASSWORD_RESET'
  | 'PARTNER_CREATE' | 'PARTNER_UPDATE' | 'PARTNER_DELETE' | 'PARTNER_INVITE'
  | 'GOAL_CREATE' | 'GOAL_UPDATE' | 'GOAL_DELETE' | 'GOAL_ACCESS_DENIED' | 'GOALS_ACCESS_GRANTED' | 'GOAL_CREATED' | 'LEGACY_GOAL_ACCESS'
  | 'GOAL_ITEM_ACCESS_DENIED' | 'GOAL_CREATION_DENIED'
  | 'TRANSACTION_CREATE' | 'TRANSACTION_UPDATE' | 'TRANSACTION_DELETE'
  | 'SESSION_REGENERATED' | 'CSRF_VIOLATION' | 'RATE_LIMIT_EXCEEDED'
  | 'TELEGRAM_AUTH' | 'AUTH_TOKEN_ACCESSED'
  | 'PARTNER_INVITE_CREATED' | 'PARTNER_INVITE_ACCESSED' | 'PARTNER_INVITE_ACCEPTED'
  | 'SETTINGS_ACCESS_DENIED' | 'SETTINGS_CREATED' | 'SETTINGS_ACCESSED' | 'SETTINGS_UPDATE_DENIED'
  | 'SETTINGS_CREATED_WITH_UPDATE' | 'SETTINGS_OWNERSHIP_VIOLATION' | 'SETTINGS_UPDATED'
  | 'PLANNING_ACCESS_DENIED' | 'PLANNING_TRANSACTIONS_ACCESSED' | 'PLANNING_CREATE_DENIED'
  | 'PLANNING_TRANSACTION_CREATED' | 'PLANNING_TRANSACTION_UPDATED' | 'PLANNING_TRANSACTION_DELETED'
  | 'PLANNING_FORECASTS_ACCESSED' | 'PLANNING_FORECAST_CREATED'
  | 'PLANNING_SAVINGS_ACCESSED' | 'PLANNING_SAVINGS_CREATED'
  | 'PLANNING_PURCHASES_ACCESSED' | 'PLANNING_PURCHASE_CREATED' | 'PLANNING_PURCHASE_UPDATED' | 'PLANNING_PURCHASE_DELETED'
  | 'AI_ANALYSIS_REQUESTED' | 'AI_TIPS_REQUESTED' | 'AI_GOAL_ANALYSIS_REQUESTED'
  | 'CATEGORIES_ACCESSED' | 'CATEGORY_SUGGESTION_REQUESTED' | 'CATEGORY_CREATED'
  | 'CATEGORY_UPDATED' | 'CATEGORY_DELETED' | 'SYSTEM_CATEGORIES_INITIALIZED'
  | 'CATEGORY_LEARNING_UPDATED'
  | 'BUDGET_LIMITS_ACCESS_DENIED' | 'BUDGET_LIMITS_VIEWED' | 'BUDGET_LIMIT_CREATION_DENIED'
  | 'BUDGET_LIMIT_CREATED' | 'BUDGET_LIMIT_UPDATE_DENIED' | 'BUDGET_LIMIT_UPDATED'
  | 'BUDGET_LIMIT_DELETE_DENIED' | 'BUDGET_LIMIT_DELETED'
  | 'WALLETS_ACCESSED' | 'WALLET_CREATED' | 'WALLET_UPDATED' | 'WALLET_DELETED'
  | 'CALIBRATION_CREATED' | 'CALIBRATIONS_ACCESSED';

export interface AuditLogEntry {
  timestamp: string;
  eventType: AuditEventType;
  userId?: number;
  sessionId?: string;
  ip?: string;
  userAgent?: string;
  success: boolean;
  resource?: string;
  resourceId?: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  metadata?: Record<string, any>;
  risk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  service: string;
  environment: string;
  correlationId?: string;
  userId?: number;
  metadata?: Record<string, any>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  request?: {
    method: string;
    path: string;
    userAgent?: string;
    ip?: string;
    duration?: number;
    statusCode?: number;
  };
  performance?: {
    cpuUsage?: NodeJS.CpuUsage;
    memoryUsage?: NodeJS.MemoryUsage;
    responseTime?: number;
  };
}

class Logger {
  private readonly service: string = 'togetherbudget-api';
  private readonly environment: string = process.env.NODE_ENV || 'development';
  private readonly enabledLevels: Set<LogLevel>;

  constructor() {
    // Configure log levels based on environment
    this.enabledLevels = new Set<LogLevel>(['error', 'warn', 'info']);
    
    if (this.environment === 'development') {
      this.enabledLevels.add('debug');
    }
    
    if (this.environment === 'production') {
      this.enabledLevels.add('fatal');
    }
  }

  private isLevelEnabled(level: LogLevel): boolean {
    return this.enabledLevels.has(level);
  }

  private formatLogEntry(entry: LogEntry): string {
    if (this.environment === 'production') {
      // JSON format for production
      return JSON.stringify(entry);
    } else {
      // Human-readable format for development
      const timestamp = new Date(entry.timestamp).toLocaleTimeString();
      const level = entry.level.toUpperCase().padEnd(5);
      let message = `${timestamp} [${level}] ${entry.message}`;
      
      if (entry.request) {
        message += ` | ${entry.request.method} ${entry.request.path}`;
        if (entry.request.statusCode) {
          message += ` ${entry.request.statusCode}`;
        }
        if (entry.request.duration) {
          message += ` in ${entry.request.duration}ms`;
        }
      }
      
      if (entry.metadata && Object.keys(entry.metadata).length > 0) {
        message += ` | metadata: ${JSON.stringify(entry.metadata)}`;
      }
      
      if (entry.error) {
        message += `\n  Error: ${entry.error.message}`;
        if (entry.error.stack && this.environment === 'development') {
          message += `\n  Stack: ${entry.error.stack}`;
        }
      }
      
      return message;
    }
  }

  private writeLog(entry: LogEntry): void {
    if (!this.isLevelEnabled(entry.level)) return;

    const formattedMessage = this.formatLogEntry(entry);
    
    // Output to appropriate stream
    if (entry.level === 'error' || entry.level === 'fatal') {
      console.error(formattedMessage);
    } else {
      console.log(formattedMessage);
    }

    // In production, also send to external logging service
    if (this.environment === 'production') {
      this.sendToExternalService(entry);
    }
  }

  private sendToExternalService(entry: LogEntry): void {
    // Placeholder for external logging service integration
    // Examples: Datadog, New Relic, Sentry, CloudWatch, etc.
    // Implementation would depend on chosen service
  }

  private createBaseEntry(
    level: LogLevel,
    message: string,
    metadata?: Record<string, any>
  ): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      service: this.service,
      environment: this.environment,
      correlationId: this.generateCorrelationId(),
      metadata,
    };
  }

  private generateCorrelationId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  // Public logging methods
  debug(message: string, metadata?: Record<string, any>): void {
    const entry = this.createBaseEntry('debug', message, metadata);
    this.writeLog(entry);
  }

  info(message: string, metadata?: Record<string, any>): void {
    const entry = this.createBaseEntry('info', message, metadata);
    this.writeLog(entry);
  }

  warn(message: string, metadata?: Record<string, any>): void {
    const entry = this.createBaseEntry('warn', message, metadata);
    this.writeLog(entry);
  }

  error(message: string, error?: Error, metadata?: Record<string, any>): void {
    const entry = this.createBaseEntry('error', message, metadata);
    
    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }
    
    this.writeLog(entry);
  }

  fatal(message: string, error?: Error, metadata?: Record<string, any>): void {
    const entry = this.createBaseEntry('fatal', message, metadata);
    
    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }
    
    this.writeLog(entry);
  }

  // Request logging with performance metrics
  logRequest(
    req: Request,
    res: Response,
    duration: number,
    metadata?: Record<string, any>
  ): void {
    const entry = this.createBaseEntry('info', 'HTTP Request', metadata);
    
    entry.request = {
      method: req.method,
      path: req.path,
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress,
      duration,
      statusCode: res.statusCode,
    };

    entry.performance = {
      responseTime: duration,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
    };

    // Log user context if available
    if (req.user?.id) {
      entry.userId = req.user.id;
    }

    this.writeLog(entry);
  }

  // Authentication events
  logAuth(
    event: 'login' | 'logout' | 'register' | 'failed_login' | 'failed_register',
    userId?: number,
    metadata?: Record<string, any>
  ): void {
    const message = `Authentication event: ${event}`;
    const entry = this.createBaseEntry(
      event.includes('failed') ? 'warn' : 'info',
      message,
      { authEvent: event, ...metadata }
    );
    
    if (userId) {
      entry.userId = userId;
    }
    
    this.writeLog(entry);
  }

  // Business logic events
  logBusiness(
    event: string,
    userId?: number,
    metadata?: Record<string, any>
  ): void {
    const entry = this.createBaseEntry('info', `Business event: ${event}`, {
      businessEvent: event,
      ...metadata,
    });
    
    if (userId) {
      entry.userId = userId;
    }
    
    this.writeLog(entry);
  }

  // Database operations
  logDatabase(
    operation: string,
    table?: string,
    duration?: number,
    metadata?: Record<string, any>
  ): void {
    const message = `Database ${operation}${table ? ` on ${table}` : ''}`;
    const entry = this.createBaseEntry('debug', message, {
      dbOperation: operation,
      table,
      duration,
      ...metadata,
    });
    
    this.writeLog(entry);
  }

  // Currency service specific logging
  logCurrency(
    event: 'rate_fetch' | 'rate_cache_hit' | 'rate_cache_miss' | 'conversion',
    metadata?: Record<string, any>
  ): void {
    const entry = this.createBaseEntry('info', `Currency event: ${event}`, {
      currencyEvent: event,
      ...metadata,
    });
    
    this.writeLog(entry);
  }

  // Telegram bot logging
  logTelegram(
    event: 'message_received' | 'message_sent' | 'command_processed' | 'polling_error',
    telegramUserId?: number,
    metadata?: Record<string, any>
  ): void {
    const level = event === 'polling_error' ? 'error' : 'info';
    const entry = this.createBaseEntry(level, `Telegram event: ${event}`, {
      telegramEvent: event,
      telegramUserId,
      ...metadata,
    });
    
    this.writeLog(entry);
  }

  // Performance metrics
  logPerformance(metric: string, value: number, unit: string = 'ms'): void {
    const entry = this.createBaseEntry('info', `Performance metric: ${metric}`, {
      performanceMetric: metric,
      value,
      unit,
    });
    
    this.writeLog(entry);
  }

  // Security events
  logSecurity(
    event: 'suspicious_activity' | 'rate_limit_exceeded' | 'invalid_token' | 'unauthorized_access',
    ip?: string,
    userId?: number,
    metadata?: Record<string, any>
  ): void {
    const entry = this.createBaseEntry('warn', `Security event: ${event}`, {
      securityEvent: event,
      ip,
      ...metadata,
    });
    
    if (userId) {
      entry.userId = userId;
    }
    
    this.writeLog(entry);
  }

  // Security: Audit logging for compliance and security monitoring
  audit(auditData: {
    eventType: AuditEventType;
    userId?: number;
    sessionId?: string;
    ip?: string;
    userAgent?: string;
    success: boolean;
    resource?: string;
    resourceId?: string;
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    metadata?: Record<string, any>;
    risk?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  }): void {
    const auditEntry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      eventType: auditData.eventType,
      userId: auditData.userId,
      sessionId: auditData.sessionId,
      ip: auditData.ip,
      userAgent: auditData.userAgent,
      success: auditData.success,
      resource: auditData.resource,
      resourceId: auditData.resourceId,
      oldValues: auditData.oldValues,
      newValues: auditData.newValues,
      metadata: auditData.metadata,
      risk: auditData.risk || 'MEDIUM'
    };

    // Create structured log entry for audit trail
    const logEntry = this.createBaseEntry(
      auditData.success ? 'info' : 'warn',
      `AUDIT: ${auditData.eventType} - ${auditData.success ? 'SUCCESS' : 'FAILED'}`,
      {
        audit: auditEntry,
        category: 'SECURITY_AUDIT',
        compliance: true
      }
    );

    if (auditData.userId) {
      logEntry.userId = auditData.userId;
    }

    this.writeLog(logEntry);

    // Additionally log high-risk events as warnings
    if (auditEntry.risk === 'HIGH' || auditEntry.risk === 'CRITICAL') {
      this.warn(`HIGH-RISK AUDIT EVENT: ${auditData.eventType}`, {
        userId: auditData.userId,
        ip: auditData.ip,
        details: auditData.metadata
      });
    }
  }
}

// Export singleton instance
export const logger = new Logger();

// Express middleware for request logging
export function requestLogger() {
  return (req: Request, res: Response, next: Function) => {
    const startTime = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      
      // Skip logging static assets and health checks
      if (req.path.startsWith('/assets') || req.path === '/health') {
        return;
      }
      
      logger.logRequest(req, res, duration);
    });
    
    next();
  };
}

// Error logging middleware
export function errorLogger() {
  return (error: Error, req: Request, res: Response, next: Function) => {
    logger.error('Unhandled request error', error, {
      path: req.path,
      method: req.method,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
      userId: req.user?.id,
    });
    
    next(error);
  };
}