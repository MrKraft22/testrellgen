/**
 * API Key Repository
 * Handles user API keys with encryption
 * Uses Encryption utility for secure storage
 */

import { eq, and } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import { Encryption } from '../utils/encryption.js';
import {
  userApiKeys,
  type UserApiKey,
  type InsertUserApiKey,
  type UpdateUserApiKey,
} from '@shared/schema';

export class ApiKeyRepository extends BaseRepository<UserApiKey, InsertUserApiKey, UpdateUserApiKey> {
  protected getTable() {
    return userApiKeys;
  }

  protected getRepositoryName(): string {
    return 'ApiKeyRepository';
  }

  /**
   * Create API key with encryption
   * Automatically encrypts the key before storing
   */
  async create(data: InsertUserApiKey): Promise<UserApiKey> {
    try {
      // Encrypt API key
      const { encrypted, iv, tag } = Encryption.encrypt(data.apiKey);

      const [key] = await this.db
        .insert(userApiKeys)
        .values({
          ...data,
          apiKey: encrypted,
          encryptionIv: iv,
          encryptionTag: tag,
        } as any)
        .returning();

      this.logger.info('API key created (encrypted)', {
        keyId: key.id,
        userId: key.userId,
        service: key.service
      });

      // Return with decrypted key
      return {
        ...key,
        apiKey: data.apiKey
      };
    } catch (error) {
      this.logger.error('ApiKeyRepository.create failed', error as Error);
      throw error;
    }
  }

  /**
   * Find API key by user and service
   * Automatically decrypts the key
   */
  async findByUserAndService(userId: number, service: string): Promise<UserApiKey | null> {
    try {
      const [key] = await this.db
        .select()
        .from(userApiKeys)
        .where(
          and(
            eq(userApiKeys.userId, userId),
            eq(userApiKeys.service, service),
            eq(userApiKeys.isActive, true)
          )
        )
        .limit(1);

      if (!key) {
        return null;
      }

      // Decrypt API key
      if (key.encryptionIv && key.encryptionTag) {
        try {
          const decryptedApiKey = Encryption.decrypt(
            key.apiKey,
            key.encryptionIv,
            key.encryptionTag
          );

          return {
            ...key,
            apiKey: decryptedApiKey
          };
        } catch (error) {
          this.logger.error('Failed to decrypt API key', error as Error, {
            userId,
            service,
            keyId: key.id
          });
          return null;
        }
      }

      // Legacy: unencrypted key (should not happen after migration)
      this.logger.warn('Found unencrypted API key', { userId, service, keyId: key.id });
      return key;
    } catch (error) {
      this.logger.error('ApiKeyRepository.findByUserAndService failed', error as Error, {
        userId,
        service
      });
      throw error;
    }
  }

  /**
   * Find all API keys for user
   * Returns decrypted keys
   */
  async findByUser(userId: number): Promise<UserApiKey[]> {
    try {
      const keys = await this.db
        .select()
        .from(userApiKeys)
        .where(eq(userApiKeys.userId, userId));

      // Decrypt all keys
      return keys.map(key => {
        if (key.encryptionIv && key.encryptionTag) {
          try {
            const decryptedApiKey = Encryption.decrypt(
              key.apiKey,
              key.encryptionIv,
              key.encryptionTag
            );

            return {
              ...key,
              apiKey: decryptedApiKey
            };
          } catch (error) {
            this.logger.error('Failed to decrypt API key', error as Error, {
              userId,
              keyId: key.id
            });
            // Return encrypted version if decryption fails
            return key;
          }
        }

        // Legacy: unencrypted key
        return key;
      });
    } catch (error) {
      this.logger.error('ApiKeyRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Update API key (re-encrypts if key changed)
   */
  async update(id: number, data: UpdateUserApiKey): Promise<UserApiKey> {
    try {
      // If apiKey is being updated, encrypt it
      let updateData: any = { ...data };

      if (data.apiKey) {
        const { encrypted, iv, tag } = Encryption.encrypt(data.apiKey);
        updateData = {
          ...data,
          apiKey: encrypted,
          encryptionIv: iv,
          encryptionTag: tag
        };
      }

      const [key] = await this.db
        .update(userApiKeys)
        .set(updateData)
        .where(eq(userApiKeys.id, id))
        .returning();

      if (!key) {
        throw new Error(`API key ${id} not found`);
      }

      this.logger.info('API key updated', { keyId: id });

      // Decrypt before returning
      if (key.encryptionIv && key.encryptionTag) {
        const decryptedApiKey = Encryption.decrypt(
          key.apiKey,
          key.encryptionIv,
          key.encryptionTag
        );

        return {
          ...key,
          apiKey: decryptedApiKey
        };
      }

      return key;
    } catch (error) {
      this.logger.error('ApiKeyRepository.update failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Deactivate API key (soft delete)
   */
  async deactivate(id: number): Promise<UserApiKey> {
    try {
      return await this.update(id, { isActive: false });
    } catch (error) {
      this.logger.error('ApiKeyRepository.deactivate failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Test API key decryption
   * Useful for debugging
   */
  async testDecryption(id: number): Promise<boolean> {
    try {
      const [key] = await this.db
        .select()
        .from(userApiKeys)
        .where(eq(userApiKeys.id, id))
        .limit(1);

      if (!key || !key.encryptionIv || !key.encryptionTag) {
        return false;
      }

      try {
        Encryption.decrypt(key.apiKey, key.encryptionIv, key.encryptionTag);
        return true;
      } catch {
        return false;
      }
    } catch (error) {
      this.logger.error('ApiKeyRepository.testDecryption failed', error as Error, { id });
      return false;
    }
  }

  /**
   * Get available services (distinct list)
   */
  async getAvailableServices(userId: number): Promise<string[]> {
    try {
      const keys = await this.findByUser(userId);
      const services = Array.from(new Set(keys.filter(k => k.isActive).map(k => k.service)));
      return services;
    } catch (error) {
      this.logger.error('ApiKeyRepository.getAvailableServices failed', error as Error, { userId });
      throw error;
    }
  }
}
