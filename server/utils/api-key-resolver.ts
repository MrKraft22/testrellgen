/**
 * BYOK (Bring Your Own Key) - система управления API ключами
 * Приоритет: User Key → Service Key → Environment Key
 */

import { repositories } from '../repositories/index.js';

/**
 * Resolve API key with priority:
 * 1. User Key (BYOK) - если пользователь указал свой ключ
 * 2. Service Key - общий ключ из БД для всех пользователей
 * 3. Environment Key - из .env (fallback для dev)
 */
export async function resolveApiKey(
  userId: number | undefined,
  service: 'anthropic' | 'openai'
): Promise<string | undefined> {
  // 1. Проверить user key (BYOK)
  if (userId) {
    try {
      const userKeys = await repositories.apiKeys.findByUser(userId);
      const userKey = userKeys.find(k => 
        k.service === service && 
        k.isActive !== false
      );
      
      if (userKey?.apiKey) {
        console.log(`[API Key Resolver] Using user's ${service} key`);
        return userKey.apiKey; // Auto-decrypted by repository!
      }
    } catch (error) {
      console.error(`[API Key Resolver] Error fetching user key:`, error);
    }
  }
  
  // 2. Service-level keys NOT implemented (admin-managed, not in DB)
  // Skip this step
  
  // 3. Fallback to environment
  const envKey = process.env[`${service.toUpperCase()}_API_KEY`];
  return envKey;
}

/**
 * Проверяет наличие API ключа для пользователя или системы
 */
export async function hasApiKey(
  userId: number | undefined,
  service: 'anthropic' | 'openai'
): Promise<boolean> {
  const key = await resolveApiKey(userId, service);
  return !!key;
}

/**
 * Получает тип источника API ключа (для логирования и статистики)
 */
export async function getApiKeySource(
  userId: number | undefined,
  service: 'anthropic' | 'openai'
): Promise<'user' | 'service' | 'environment' | 'none'> {
  if (userId) {
    try {
      const userKeys = await repositories.apiKeys.findByUser(userId);
      const userKey = userKeys.find(k => 
        k.service === service && 
        k.isActive !== false
      );
      
      if (userKey?.apiKey) {
        return 'user';
      }
    } catch (error) {
      console.error(`[API Key Resolver] Error in getApiKeySource:`, error);
    }
  }
  
  // Service-level keys not implemented
  // Skip this check
  
  const envKey = process.env[`${service.toUpperCase()}_API_KEY`];
  if (envKey) {
    return 'environment';
  }
  
  return 'none';
}
