/**
 * Repositories Factory
 * Central access point for all repositories
 * 
 * Usage:
 *   import { repositories } from './repositories/index.js';
 *   const user = await repositories.users.findById(1);
 */

import { UserRepository } from './user.repository.js';
import { TransactionRepository } from './transaction.repository.js';
import { GoalRepository } from './goal.repository.js';
import { WalletRepository } from './wallet.repository.js';
import { CategoryRepository } from './category.repository.js';
import { SettingsRepository } from './settings.repository.js';
import { CoupleRepository } from './couple.repository.js';
import { ApiKeyRepository } from './apikey.repository.js';
import { RecurringRepository } from './recurring.repository.js';
import { StatementRepository } from './statement.repository.js';

/**
 * Repositories Factory
 * Singleton pattern - creates repository instances once
 */
class RepositoriesFactory {
  private _users?: UserRepository;
  private _transactions?: TransactionRepository;
  private _goals?: GoalRepository;
  private _wallets?: WalletRepository;
  private _categories?: CategoryRepository;
  private _settings?: SettingsRepository;
  private _couples?: CoupleRepository;
  private _apiKeys?: ApiKeyRepository;
  private _recurring?: RecurringRepository;
  private _statements?: StatementRepository;

  get users(): UserRepository {
    if (!this._users) {
      this._users = new UserRepository();
    }
    return this._users;
  }

  get transactions(): TransactionRepository {
    if (!this._transactions) {
      this._transactions = new TransactionRepository();
    }
    return this._transactions;
  }

  get goals(): GoalRepository {
    if (!this._goals) {
      this._goals = new GoalRepository();
    }
    return this._goals;
  }

  get wallets(): WalletRepository {
    if (!this._wallets) {
      this._wallets = new WalletRepository();
    }
    return this._wallets;
  }

  get categories(): CategoryRepository {
    if (!this._categories) {
      this._categories = new CategoryRepository();
    }
    return this._categories;
  }

  get settings(): SettingsRepository {
    if (!this._settings) {
      this._settings = new SettingsRepository();
    }
    return this._settings;
  }

  get couples(): CoupleRepository {
    if (!this._couples) {
      this._couples = new CoupleRepository();
    }
    return this._couples;
  }

  get apiKeys(): ApiKeyRepository {
    if (!this._apiKeys) {
      this._apiKeys = new ApiKeyRepository();
    }
    return this._apiKeys;
  }

  get recurring(): RecurringRepository {
    if (!this._recurring) {
      this._recurring = new RecurringRepository();
    }
    return this._recurring;
  }

  get statements(): StatementRepository {
    if (!this._statements) {
      this._statements = new StatementRepository();
    }
    return this._statements;
  }
}

// Export singleton instance
export const repositories = new RepositoriesFactory();

// Export classes for testing/mocking
export { UserRepository } from './user.repository.js';
export { TransactionRepository } from './transaction.repository.js';
export { GoalRepository } from './goal.repository.js';
export { WalletRepository } from './wallet.repository.js';
export { CategoryRepository } from './category.repository.js';
export { SettingsRepository } from './settings.repository.js';
export { CoupleRepository } from './couple.repository.js';
export { ApiKeyRepository } from './apikey.repository.js';
export { RecurringRepository } from './recurring.repository.js';
export { StatementRepository } from './statement.repository.js';
export { BaseRepository } from './base.repository.js';
