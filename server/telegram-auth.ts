import crypto from 'crypto';
import { logger } from './logger';

export interface TelegramAuthData {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

export class TelegramAuth {
  private botToken: string;

  constructor(botToken: string) {
    if (!botToken || botToken.length === 0) {
      throw new Error('TELEGRAM_BOT_TOKEN is required for Telegram Mini App authentication');
    }
    this.botToken = botToken;
  }

  /**
   * Validate Telegram Web App initData
   * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
   */
  validateInitData(initData: string): boolean {
    try {
      const urlParams = new URLSearchParams(initData);
      const hash = urlParams.get('hash');
      
      if (!hash) {
        logger.error('Telegram auth validation failed: no hash provided');
        return false;
      }

      urlParams.delete('hash');
      
      // Create data-check-string
      const dataCheckString = Array.from(urlParams.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');

      // Create secret key
      const secretKey = crypto
        .createHmac('sha256', 'WebAppData')
        .update(this.botToken)
        .digest();

      // Calculate hash
      const calculatedHash = crypto
        .createHmac('sha256', secretKey)
        .update(dataCheckString)
        .digest('hex');

      const isValid = calculatedHash === hash;
      
      if (!isValid) {
        logger.warn('Telegram auth validation failed: hash mismatch', {
          calculatedHash,
          receivedHash: hash
        });
      }

      // Check auth_date is not too old (optional, recommended within 1 hour)
      const authDate = urlParams.get('auth_date');
      if (authDate) {
        const authTimestamp = parseInt(authDate, 10);
        const now = Math.floor(Date.now() / 1000);
        const oneHour = 3600;
        
        if (now - authTimestamp > oneHour) {
          logger.warn('Telegram auth validation failed: auth_date too old', {
            authDate: authTimestamp,
            now,
            diff: now - authTimestamp
          });
          return false;
        }
      }

      return isValid;
    } catch (error) {
      logger.error('Telegram auth validation error', error as Error);
      return false;
    }
  }

  /**
   * Parse Telegram user data from initData
   */
  parseUserData(initData: string): TelegramAuthData | null {
    try {
      const urlParams = new URLSearchParams(initData);
      const userJson = urlParams.get('user');
      const hash = urlParams.get('hash');
      const authDate = urlParams.get('auth_date');

      if (!userJson || !hash || !authDate) {
        logger.error('Telegram auth parse failed: missing required fields');
        return null;
      }

      const user = JSON.parse(userJson);
      
      return {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        username: user.username,
        photo_url: user.photo_url,
        auth_date: parseInt(authDate, 10),
        hash,
      };
    } catch (error) {
      logger.error('Telegram auth parse error', error as Error);
      return null;
    }
  }
}

// Only create telegramAuth if TELEGRAM_BOT_TOKEN is configured
export const telegramAuth = process.env.TELEGRAM_BOT_TOKEN 
  ? new TelegramAuth(process.env.TELEGRAM_BOT_TOKEN)
  : null;
