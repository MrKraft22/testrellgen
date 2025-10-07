import { bot } from './telegram-bot.js';
import { metrics } from './health.js';
import { logger } from './logger.js';

const ALERT_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const ERROR_RATE_THRESHOLD = 1; // 1%
const MIN_REQUESTS_FOR_ALERT = 10; // Minimum requests to consider alerting

let lastAlertTime = 0;
let alertCheckInterval: NodeJS.Timeout | null = null;

export function startAlertMonitoring() {
  if (alertCheckInterval) {
    logger.warn('Alert monitoring already running');
    return;
  }

  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  
  if (!adminChatId) {
    logger.warn('TELEGRAM_ADMIN_CHAT_ID not configured, alert monitoring disabled');
    return;
  }

  logger.info('Starting alert monitoring service', {
    interval: `${ALERT_INTERVAL_MS / 1000}s`,
    threshold: `${ERROR_RATE_THRESHOLD}%`,
    adminChatId
  });

  alertCheckInterval = setInterval(async () => {
    await checkErrorRate(adminChatId);
  }, ALERT_INTERVAL_MS);

  // Run initial check after 1 minute
  setTimeout(() => checkErrorRate(adminChatId), 60 * 1000);
}

export function stopAlertMonitoring() {
  if (alertCheckInterval) {
    clearInterval(alertCheckInterval);
    alertCheckInterval = null;
    logger.info('Alert monitoring stopped');
  }
}

async function checkErrorRate(adminChatId: string): Promise<void> {
  try {
    const metricsData = metrics.getMetrics();
    const { requestCount, errorCount } = metricsData;

    // Skip if not enough requests
    if (requestCount < MIN_REQUESTS_FOR_ALERT) {
      logger.debug('Skipping alert check: insufficient requests', { requestCount, minRequired: MIN_REQUESTS_FOR_ALERT });
      return;
    }

    const errorRate = (errorCount / requestCount) * 100;

    logger.debug('Error rate check', {
      requestCount,
      errorCount,
      errorRate: `${errorRate.toFixed(2)}%`,
      threshold: `${ERROR_RATE_THRESHOLD}%`
    });

    // Check if error rate exceeds threshold
    if (errorRate > ERROR_RATE_THRESHOLD) {
      const now = Date.now();
      const timeSinceLastAlert = now - lastAlertTime;

      // Avoid alert spam - don't send more than once per interval
      if (timeSinceLastAlert < ALERT_INTERVAL_MS) {
        logger.debug('Skipping alert: too soon since last alert', {
          timeSinceLastAlert: `${timeSinceLastAlert / 1000}s`
        });
        return;
      }

      await sendAlert(adminChatId, {
        errorRate,
        requestCount,
        errorCount,
        threshold: ERROR_RATE_THRESHOLD
      });

      lastAlertTime = now;
    }
  } catch (error) {
    logger.error('Error during alert check', error as Error);
  }
}

async function sendAlert(
  chatId: string,
  data: {
    errorRate: number;
    requestCount: number;
    errorCount: number;
    threshold: number;
  }
): Promise<void> {
  try {
    const { errorRate, requestCount, errorCount, threshold } = data;

    const message = `
🚨 <b>High Error Rate Alert</b>

⚠️ Error rate: <b>${errorRate.toFixed(2)}%</b> (threshold: ${threshold}%)
📊 Total requests: ${requestCount}
❌ Errors: ${errorCount}

Environment: ${process.env.NODE_ENV || 'development'}
Timestamp: ${new Date().toISOString()}
`.trim();

    await bot.sendMessage(chatId, message, {
      parse_mode: 'HTML'
    });

    logger.info('Alert sent to admin', {
      chatId,
      errorRate: `${errorRate.toFixed(2)}%`,
      requestCount,
      errorCount
    });
  } catch (error) {
    logger.error('Failed to send alert to Telegram', error as Error, {
      chatId
    });
  }
}
