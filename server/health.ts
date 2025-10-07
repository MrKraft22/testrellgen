import type { Request, Response } from 'express';
import { db } from './db';
import { logger } from './logger';

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  environment: string;
  uptime: number;
  dbLatencyMs: number;
  queueMode: 'sync' | 'async';
  checks: {
    database: CheckResult;
    memory: CheckResult;
    telegram: CheckResult;
    currency: CheckResult;
  };
  metrics: {
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage;
    requestCount: number;
    errorCount: number;
    avgResponseTime: number;
  };
}

export interface CheckResult {
  status: 'pass' | 'warn' | 'fail';
  responseTime: number;
  details?: string;
  error?: string;
}

// Simple metrics store (in production, use Redis or similar)
class MetricsStore {
  private requestCount = 0;
  private errorCount = 0;
  private responseTimes: number[] = [];
  private readonly maxResponseTimes = 100; // Keep last 100 response times

  incrementRequests(): void {
    this.requestCount++;
  }

  incrementErrors(): void {
    this.errorCount++;
  }

  addResponseTime(time: number): void {
    this.responseTimes.push(time);
    if (this.responseTimes.length > this.maxResponseTimes) {
      this.responseTimes.shift();
    }
  }

  getMetrics() {
    const avgResponseTime = this.responseTimes.length > 0
      ? this.responseTimes.reduce((sum, time) => sum + time, 0) / this.responseTimes.length
      : 0;

    return {
      requestCount: this.requestCount,
      errorCount: this.errorCount,
      avgResponseTime: Math.round(avgResponseTime * 100) / 100,
    };
  }

  reset(): void {
    this.requestCount = 0;
    this.errorCount = 0;
    this.responseTimes = [];
  }
}

export const metrics = new MetricsStore();

// Health check functions
async function checkDatabase(): Promise<CheckResult> {
  const start = Date.now();
  
  try {
    // Simple query to test database connectivity
    await db.execute('SELECT 1');
    
    const responseTime = Date.now() - start;
    
    if (responseTime > 1000) {
      return {
        status: 'warn',
        responseTime,
        details: 'Database responding slowly',
      };
    }
    
    return {
      status: 'pass',
      responseTime,
      details: 'Database connection healthy',
    };
  } catch (error) {
    return {
      status: 'fail',
      responseTime: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown database error',
    };
  }
}

async function checkMemory(): Promise<CheckResult> {
  const start = Date.now();
  
  try {
    const memUsage = process.memoryUsage();
    const memUsedMB = memUsage.heapUsed / 1024 / 1024;
    const memTotalMB = memUsage.heapTotal / 1024 / 1024;
    const memUsagePercent = (memUsedMB / memTotalMB) * 100;
    
    const responseTime = Date.now() - start;
    
    // Adjust thresholds based on environment
    const isDevelopment = process.env.NODE_ENV === 'development';
    const failThreshold = isDevelopment ? 98 : 90; // More lenient in development
    const warnThreshold = isDevelopment ? 95 : 80; // More lenient in development
    
    if (memUsagePercent > failThreshold) {
      return {
        status: 'fail',
        responseTime,
        details: `Memory usage critical: ${memUsagePercent.toFixed(1)}% (threshold: ${failThreshold}%)`,
      };
    }
    
    if (memUsagePercent > warnThreshold) {
      return {
        status: 'warn',
        responseTime,
        details: `Memory usage high: ${memUsagePercent.toFixed(1)}% (threshold: ${warnThreshold}%)`,
      };
    }
    
    return {
      status: 'pass',
      responseTime,
      details: `Memory usage normal: ${memUsagePercent.toFixed(1)}% (thresholds: warn ${warnThreshold}%, fail ${failThreshold}%)`,
    };
  } catch (error) {
    return {
      status: 'fail',
      responseTime: Date.now() - start,
      error: error instanceof Error ? error.message : 'Memory check failed',
    };
  }
}

async function checkTelegram(): Promise<CheckResult> {
  const start = Date.now();
  
  try {
    // Check if Telegram bot token is configured
    if (!process.env.TELEGRAM_BOT_TOKEN) {
      return {
        status: 'warn',
        responseTime: Date.now() - start,
        details: 'Telegram bot not configured (optional)',
      };
    }
    
    // In a real implementation, you might ping Telegram API
    // For now, we'll just check if the token exists
    return {
      status: 'pass',
      responseTime: Date.now() - start,
      details: 'Telegram bot configured',
    };
  } catch (error) {
    return {
      status: 'fail',
      responseTime: Date.now() - start,
      error: error instanceof Error ? error.message : 'Telegram check failed',
    };
  }
}

async function checkCurrency(): Promise<CheckResult> {
  const start = Date.now();
  
  try {
    // Test currency service by importing and checking cache
    const { getExchangeRateInfo } = await import('./currency-service');
    const rateInfo = await getExchangeRateInfo();
    
    const responseTime = Date.now() - start;
    
    // Defensive programming - handle edge cases
    if (!rateInfo || !rateInfo.lastUpdated || typeof rateInfo.rate !== 'number') {
      return {
        status: 'warn',
        responseTime,
        details: 'Currency service returned invalid data',
      };
    }
    
    const cacheAge = Date.now() - rateInfo.lastUpdated.getTime();
    const cacheAgeHours = cacheAge / (1000 * 60 * 60);
    
    // Treat very old cache as warning rather than failure
    if (cacheAgeHours > 24) {
      return {
        status: 'warn',
        responseTime,
        details: `Exchange rate cache stale: ${cacheAgeHours.toFixed(1)} hours old (rate: ${rateInfo.rate} from ${rateInfo.source})`,
      };
    }
    
    if (responseTime > 5000) {
      return {
        status: 'warn',
        responseTime,
        details: `Currency service responding slowly (${responseTime}ms)`,
      };
    }
    
    return {
      status: 'pass',
      responseTime,
      details: `Exchange rate fresh: ${rateInfo.rate} from ${rateInfo.source} (${cacheAgeHours.toFixed(1)}h old)`,
    };
  } catch (error) {
    // Currency service failure should not make the entire app unhealthy
    // This is a non-critical service for basic app functionality
    return {
      status: 'warn',
      responseTime: Date.now() - start,
      details: `Currency service unavailable: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

// Main health check function
export async function performHealthCheck(): Promise<HealthStatus> {
  const startTime = Date.now();
  
  logger.debug('Performing health check');
  
  try {
    // Run all checks in parallel for better performance
    const [databaseCheck, memoryCheck, telegramCheck, currencyCheck] = await Promise.all([
      checkDatabase(),
      checkMemory(),
      checkTelegram(),
      checkCurrency(),
    ]);
    
    const checks = {
      database: databaseCheck,
      memory: memoryCheck,
      telegram: telegramCheck,
      currency: currencyCheck,
    };
    
    // Determine overall status - exclude currency from critical health assessment
    // Currency is a non-critical service that should not affect overall app health
    const criticalChecks = {
      database: databaseCheck,
      memory: memoryCheck,
      telegram: telegramCheck,
      // currency excluded - it's informational only
    };
    
    const hasFailures = Object.values(criticalChecks).some(check => check.status === 'fail');
    const hasWarnings = Object.values(criticalChecks).some(check => check.status === 'warn');
    
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    if (hasFailures) {
      overallStatus = 'unhealthy';
    } else if (hasWarnings) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }
    
    const result: HealthStatus = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      uptime: process.uptime(),
      dbLatencyMs: databaseCheck.responseTime,
      queueMode: process.env.QUEUE_ENABLED === 'true' ? 'async' : 'sync',
      checks,
      metrics: {
        memoryUsage: process.memoryUsage(),
        cpuUsage: process.cpuUsage(),
        ...metrics.getMetrics(),
      },
    };
    
    const duration = Date.now() - startTime;
    logger.info('Health check completed', {
      status: overallStatus,
      duration,
      checksCount: Object.keys(checks).length,
    });
    
    return result;
  } catch (error) {
    logger.error('Health check failed', error instanceof Error ? error : undefined);
    
    return {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      uptime: process.uptime(),
      dbLatencyMs: 0,
      queueMode: process.env.QUEUE_ENABLED === 'true' ? 'async' : 'sync',
      checks: {
        database: { status: 'fail', responseTime: 0, error: 'Health check crashed' },
        memory: { status: 'fail', responseTime: 0, error: 'Health check crashed' },
        telegram: { status: 'fail', responseTime: 0, error: 'Health check crashed' },
        currency: { status: 'fail', responseTime: 0, error: 'Health check crashed' },
      },
      metrics: {
        memoryUsage: process.memoryUsage(),
        cpuUsage: process.cpuUsage(),
        requestCount: 0,
        errorCount: 0,
        avgResponseTime: 0,
      },
    };
  }
}

// Express route handlers
export async function healthHandler(req: Request, res: Response): Promise<void> {
  try {
    const healthStatus = await performHealthCheck();
    
    // Set appropriate HTTP status code
    let statusCode = 200;
    if (healthStatus.status === 'degraded') {
      statusCode = 200; // Still operational
    } else if (healthStatus.status === 'unhealthy') {
      statusCode = 503; // Service unavailable
    }
    
    res.status(statusCode).json(healthStatus);
  } catch (error) {
    logger.error('Health endpoint error', error instanceof Error ? error : undefined);
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
    });
  }
}

// Simple readiness probe (lighter than full health check)
export async function readinessHandler(req: Request, res: Response): Promise<void> {
  try {
    // Quick database check
    await db.execute('SELECT 1');
    
    res.status(200).json({
      status: 'ready',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Readiness check failed', error instanceof Error ? error : undefined);
    res.status(503).json({
      status: 'not_ready',
      timestamp: new Date().toISOString(),
      error: 'Database not available',
    });
  }
}

// Liveness probe (even simpler)
export function livenessHandler(req: Request, res: Response): void {
  res.status(200).json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
}

// Metrics endpoint
export function metricsHandler(req: Request, res: Response): void {
  const allMetrics = {
    ...metrics.getMetrics(),
    memoryUsage: process.memoryUsage(),
    cpuUsage: process.cpuUsage(),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
  
  res.status(200).json(allMetrics);
}

// Middleware to track metrics
export function metricsMiddleware() {
  return (req: Request, res: Response, next: Function) => {
    const startTime = Date.now();
    
    metrics.incrementRequests();
    
    res.on('finish', () => {
      const responseTime = Date.now() - startTime;
      metrics.addResponseTime(responseTime);
      
      // Error counting is now handled in errorHandler for better accuracy
      // Status code based error counting removed to avoid double counting
    });
    
    next();
  };
}