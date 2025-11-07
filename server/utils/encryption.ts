/**
 * Encryption Utility - AES-256-GCM
 * Используется для шифрования чувствительных данных (API keys, tokens)
 * 
 * Security:
 * - Algorithm: AES-256-GCM (authenticated encryption)
 * - Key size: 256 bits (32 bytes)
 * - IV: Random 16 bytes per encryption
 * - Auth tag: 16 bytes for integrity verification
 */

import crypto from 'crypto';
import { logger } from '../logger.js';

export class EncryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EncryptionError';
  }
}

export class Encryption {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 16;
  private static readonly TAG_LENGTH = 16;
  private static readonly KEY_LENGTH = 32; // 256 bits
  
  /**
   * Получить ключ шифрования из environment
   * ВАЖНО: ENCRYPTION_KEY должен быть 64 hex символа (32 bytes)
   */
  private static getKey(): Buffer {
    const key = process.env.ENCRYPTION_KEY;
    
    if (!key) {
      throw new EncryptionError(
        'ENCRYPTION_KEY is not set in environment variables. ' +
        'Generate with: openssl rand -hex 32'
      );
    }
    
    if (key.length !== this.KEY_LENGTH * 2) { // hex = 2 chars per byte
      throw new EncryptionError(
        `ENCRYPTION_KEY must be ${this.KEY_LENGTH * 2} hex characters (${this.KEY_LENGTH} bytes). ` +
        `Current length: ${key.length}. Generate with: openssl rand -hex 32`
      );
    }
    
    try {
      return Buffer.from(key, 'hex');
    } catch (error) {
      throw new EncryptionError('ENCRYPTION_KEY must be valid hex string');
    }
  }

  /**
   * Шифрует текст с использованием AES-256-GCM
   * 
   * @param plaintext - Текст для шифрования
   * @returns Объект с зашифрованными данными, IV и auth tag
   * 
   * @example
   * const result = Encryption.encrypt('my-api-key-123');
   * // Store result.encrypted, result.iv, result.tag in database
   */
  static encrypt(plaintext: string): {
    encrypted: string;
    iv: string;
    tag: string;
  } {
    try {
      // Generate random IV (initialization vector)
      const iv = crypto.randomBytes(this.IV_LENGTH);
      
      // Create cipher
      const cipher = crypto.createCipheriv(
        this.ALGORITHM,
        this.getKey(),
        iv
      );
      
      // Encrypt
      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      // Get authentication tag
      const tag = cipher.getAuthTag();
      
      return {
        encrypted,
        iv: iv.toString('hex'),
        tag: tag.toString('hex')
      };
    } catch (error) {
      logger.error('Encryption failed', error as Error);
      throw new EncryptionError(`Encryption failed: ${(error as Error).message}`);
    }
  }

  /**
   * Расшифровывает данные, зашифрованные с помощью encrypt()
   * 
   * @param encrypted - Зашифрованные данные (hex)
   * @param iv - Initialization vector (hex)
   * @param tag - Authentication tag (hex)
   * @returns Расшифрованный текст
   * 
   * @throws EncryptionError если данные повреждены или неверный ключ
   * 
   * @example
   * const plaintext = Encryption.decrypt(
   *   result.encrypted,
   *   result.iv,
   *   result.tag
   * );
   */
  static decrypt(encrypted: string, iv: string, tag: string): string {
    try {
      // Create decipher
      const decipher = crypto.createDecipheriv(
        this.ALGORITHM,
        this.getKey(),
        Buffer.from(iv, 'hex')
      );
      
      // Set authentication tag
      decipher.setAuthTag(Buffer.from(tag, 'hex'));
      
      // Decrypt
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      logger.error('Decryption failed', error as Error);
      throw new EncryptionError(
        'Decryption failed. Data may be corrupted or encryption key changed.'
      );
    }
  }

  /**
   * Генерирует случайный ключ шифрования
   * Используется для создания нового ENCRYPTION_KEY
   * 
   * @returns Hex строка длиной 64 символа (32 bytes)
   * 
   * @example
   * const key = Encryption.generateKey();
   * console.log(`ENCRYPTION_KEY=${key}`);
   */
  static generateKey(): string {
    return crypto.randomBytes(this.KEY_LENGTH).toString('hex');
  }

  /**
   * Проверяет валидность ключа шифрования
   * 
   * @param key - Ключ для проверки
   * @returns true если ключ валидный
   */
  static isValidKey(key: string): boolean {
    if (!key || typeof key !== 'string') {
      return false;
    }
    
    if (key.length !== this.KEY_LENGTH * 2) {
      return false;
    }
    
    // Check if valid hex
    return /^[0-9a-f]+$/i.test(key);
  }

  /**
   * Тестирует работоспособность шифрования
   * Полезно для диагностики проблем
   * 
   * @returns true если тест прошёл успешно
   */
  static test(): boolean {
    try {
      const testData = 'test-encryption-data-' + Date.now();
      const { encrypted, iv, tag } = this.encrypt(testData);
      const decrypted = this.decrypt(encrypted, iv, tag);
      
      const success = decrypted === testData;
      
      if (success) {
        logger.info('Encryption test passed');
      } else {
        logger.error('Encryption test failed: decrypted data mismatch');
      }
      
      return success;
    } catch (error) {
      logger.error('Encryption test failed', error as Error);
      return false;
    }
  }
}

/**
 * Utility функция для безопасного сравнения строк
 * Защита от timing attacks
 */
export function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  return crypto.timingSafeEqual(
    Buffer.from(a),
    Buffer.from(b)
  );
}

/**
 * Генерирует криптографически безопасный случайный токен
 * 
 * @param bytes - Количество байт (по умолчанию 32)
 * @returns Hex строка
 */
export function generateSecureToken(bytes: number = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}
