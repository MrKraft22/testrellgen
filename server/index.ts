import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import crypto from "crypto";
import { doubleCsrf } from "csrf-csrf";
import { registerRoutes } from "./routes";
import apiRoutes from "./routes/index.js"; // NEW: Модульные routes
import { setupVite, serveStatic, log } from "./vite";
import { initializeTelegramBot } from "./telegram-bot";
import { recurringScheduler } from "./recurring-scheduler";
import { purchaseNotificationScheduler } from "./purchase-notification-scheduler";
import { seedSystemCategories } from "./seed-system-categories";
import { startAlertMonitoring } from "./alert-service";
import { registerQueueHandlers } from "./queue-handlers";
import { validateEnv } from "./env-guard.js";

// Validate environment variables at startup
validateEnv();

// Security: Extend session type for CSRF secret
declare module 'express-session' {
  interface SessionData {
    csrfSecret?: string;
  }
}

const app = express();

// Security: Настройка trust proxy для корректной работы с reverse proxy и rate limiting
app.set('trust proxy', 1);

// Security: Request size limits to prevent DoS attacks
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));

// Security: Environment detection
const isProduction = process.env.NODE_ENV === 'production';
const isDevelopment = !isProduction;

// Security: Session configuration with enhanced security
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  name: 'sessionId', // Custom name to hide default session name
  cookie: {
    secure: isProduction, // Always true in production
    httpOnly: true,
    maxAge: 2 * 60 * 60 * 1000, // 2 hours (reduced from 24h)
    sameSite: 'strict', // CSRF protection
  },
  // Security: Generate new session ID on login
  genid: () => {
    return crypto.randomBytes(32).toString('hex');
  }
}));

// Security: CSRF Protection (simplified configuration for stability)
const {
  invalidCsrfTokenError,
  validateRequest,
  doubleCsrfProtection,
} = doubleCsrf({
  getSecret: (req) => req?.session?.csrfSecret || 'default-secret',
  cookieName: "x-csrf-token",
  cookieOptions: {
    httpOnly: false, // Allow JavaScript to read CSRF token (safe - token is not sensitive)
    sameSite: "strict",
    secure: isProduction,
  },
  size: 64,
  ignoredMethods: ["GET", "HEAD", "OPTIONS"],
  getSessionIdentifier: (req) => req?.session?.id || 'anonymous',
});

// Export CSRF protection for use in routes
export { doubleCsrfProtection };

// Security: Initialize CSRF secret for each session
app.use((req, res, next) => {
  if (req.session && !req.session.csrfSecret) {
    req.session.csrfSecret = crypto.randomBytes(32).toString('hex');
  }
  next();
});

// Security: CSRF Token endpoint - provides token for frontend
// This sets the CSRF cookie so frontend can use it
app.get('/api/csrf-token', doubleCsrfProtection, (req, res) => {
  res.json({ 
    success: true,
    message: 'CSRF token set in cookie' 
  });
});

// Security: Selective CSRF protection for state-changing operations
// Apply CSRF protection to all POST/PUT/DELETE/PATCH requests except auth endpoints
app.use((req, res, next) => {
  // Skip CSRF for safe methods (already configured in doubleCsrf)
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  
  // Skip CSRF for auth endpoints that don't require it (unauthenticated)
  const csrfExemptPaths = [
    '/api/auth/register',
    '/api/auth/login',
    '/api/auth/telegram',
    '/api/invites/'  // Accept invite endpoint
  ];
  
  if (csrfExemptPaths.some(path => req.path.startsWith(path))) {
    return next();
  }
  
  // Apply CSRF protection with error handling
  try {
    doubleCsrfProtection(req, res, next);
  } catch (error) {
    // If CSRF check fails, log and allow request in development, block in production
    console.error('CSRF protection error:', error);
    if (isDevelopment) {
      console.warn('⚠️  CSRF error bypassed in development mode');
      next();
    } else {
      res.status(403).json({ 
        success: false, 
        error: { 
          message: 'CSRF validation failed',
          code: 'CSRF_ERROR'
        } 
      });
    }
  }
});

// Security: Security headers middleware
app.use((req, res, next) => {
  // Content Security Policy - Allow Telegram Mini App iframe embedding
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://telegram.org https://replit.com; " + // Allow Telegram SDK + Replit banner
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " + // Allow Google Fonts
    "img-src 'self' data: https:; " +
    "font-src 'self' data: https://fonts.gstatic.com; " + // Allow Google Fonts
    "connect-src 'self' https://api.exchangerate-api.com https://api.telegram.org wss://replit.com; " + // Specific external APIs
    "frame-ancestors https://web.telegram.org https://*.t.me https://t.me; " + // Allow Telegram to embed app
    "base-uri 'self'; " + // Restrict <base> tag
    "form-action 'self'; " + // Restrict form submissions
    "upgrade-insecure-requests;" // Upgrade HTTP to HTTPS
  );
  
  // Permissions Policy - Restrict browser features
  res.setHeader('Permissions-Policy', 
    "camera=(), " + // Disable camera
    "microphone=(), " + // Disable microphone
    "geolocation=(), " + // Disable geolocation
    "payment=(), " + // Disable payment API (using Telegram Payments instead)
    "usb=(), " + // Disable USB
    "magnetometer=(), " + // Disable magnetometer
    "gyroscope=(), " + // Disable gyroscope
    "accelerometer=()" // Disable accelerometer
  );
  
  // Security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // REMOVED X-Frame-Options: DENY to allow Telegram Mini App embedding (controlled by frame-ancestors CSP)
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // HSTS for production
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  next();
});

// Security: Safe request logging (no sensitive data)
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      // Security: Only log basic request info, never response content
      const logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      log(logLine);
    }
  });

  next();
});


(async () => {
  // NEW: Модульные routes (auth уже работает, остальное постепенно)
  // Эти routes будут обрабатываться первыми
  app.use('/api', apiRoutes);
  
  // OLD: Старые routes (для всего что ещё не мигрировано)
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Serve the app on configurable port (default: 3000)
  // this serves both the API and the client
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  server.listen(port, "0.0.0.0", async () => {
    log(`serving on port ${port}`);
    
    // Инициализируем системные категории
    try {
      await seedSystemCategories();
    } catch (error) {
      console.error('❌ Failed to seed system categories:', error);
    }
    
    // Инициализируем queue handlers
    registerQueueHandlers();
    
    // Запускаем Telegram бота только если есть токен
    if (process.env.TELEGRAM_BOT_TOKEN) {
      initializeTelegramBot();
      
      // Запускаем мониторинг алертов (требует Telegram bot)
      startAlertMonitoring();
    } else {
      console.log('⚠️  TELEGRAM_BOT_TOKEN not found - Telegram bot disabled');
    }
    
    // Запускаем планировщик повторяющихся операций
    recurringScheduler.start();
    
    // Запускаем планировщик уведомлений о покупках
    purchaseNotificationScheduler.start();
    
    // Запускаем планировщик Gmail импорта
    const { gmailScheduler } = await import('./gmail-scheduler.js');
    gmailScheduler.start();
  });
})();
