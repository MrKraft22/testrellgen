/**
 * Wallet Repository
 * Handles wallets and calibrations operations
 */

import { eq, and, desc, sql } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  wallets,
  calibrations,
  type Wallet,
  type InsertWallet,
  type UpdateWallet,
  type Calibration,
  type InsertCalibration,
  type UpdateCalibration,
} from '@shared/schema';

export class WalletRepository extends BaseRepository<Wallet, InsertWallet, UpdateWallet> {
  protected getTable() {
    return wallets;
  }

  protected getRepositoryName(): string {
    return 'WalletRepository';
  }

  /**
   * Find wallets by user
   */
  async findByUser(userId: number): Promise<Wallet[]> {
    try {
      return await this.db
        .select()
        .from(wallets)
        .where(eq(wallets.userId, userId))
        .orderBy(desc(wallets.createdAt));
    } catch (error) {
      this.logger.error('WalletRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find active wallets by user
   */
  async findActiveByUser(userId: number): Promise<Wallet[]> {
    try {
      return await this.db
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.userId, userId),
            eq(wallets.isActive, true)
          )
        )
        .orderBy(desc(wallets.createdAt));
    } catch (error) {
      this.logger.error('WalletRepository.findActiveByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Find wallets by couple (shared access)
   */
  async findByCouple(coupleId: number): Promise<Wallet[]> {
    try {
      return await this.db
        .select()
        .from(wallets)
        .where(eq(wallets.coupleId, coupleId))
        .orderBy(desc(wallets.createdAt));
    } catch (error) {
      this.logger.error('WalletRepository.findByCouple failed', error as Error, { coupleId });
      throw error;
    }
  }

  /**
   * Update wallet balance
   * Updates both balance (in wallet currency) and balanceUsd
   */
  async updateBalance(
    id: number,
    balance: string,
    balanceUsd: string
  ): Promise<Wallet> {
    try {
      const [wallet] = await this.db
        .update(wallets)
        .set({ balance, balanceUsd })
        .where(eq(wallets.id, id))
        .returning();

      if (!wallet) {
        throw new Error(`Wallet ${id} not found`);
      }

      this.logger.info('Wallet balance updated', {
        walletId: id,
        balance,
        balanceUsd
      });

      return wallet;
    } catch (error) {
      this.logger.error('WalletRepository.updateBalance failed', error as Error, { id });
      throw error;
    }
  }

  /**
   * Get total capital for user in USD
   */
  async getTotalCapitalUsd(userId: number): Promise<number> {
    try {
      const userWallets = await this.findActiveByUser(userId);
      
      const totalUsd = userWallets.reduce(
        (sum, wallet) => sum + parseFloat(wallet.balanceUsd),
        0
      );

      return totalUsd;
    } catch (error) {
      this.logger.error('WalletRepository.getTotalCapitalUsd failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Get wallets by type
   */
  async findByType(userId: number, type: string): Promise<Wallet[]> {
    try {
      return await this.db
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.userId, userId),
            eq(wallets.type, type)
          )
        )
        .orderBy(desc(wallets.createdAt));
    } catch (error) {
      this.logger.error('WalletRepository.findByType failed', error as Error, { userId, type });
      throw error;
    }
  }

  /**
   * Get wallets summary for user
   */
  async getSummary(userId: number): Promise<{
    totalWallets: number;
    activeWallets: number;
    totalCapitalUsd: number;
    byType: Record<string, { count: number; totalUsd: number }>;
    byCurrency: Record<string, { count: number; totalNative: number; totalUsd: number }>;
  }> {
    try {
      const userWallets = await this.findByUser(userId);
      
      const totalWallets = userWallets.length;
      const activeWallets = userWallets.filter(w => w.isActive).length;
      const totalCapitalUsd = userWallets
        .filter(w => w.isActive)
        .reduce((sum, w) => sum + parseFloat(w.balanceUsd), 0);

      // Group by type
      const byType: Record<string, { count: number; totalUsd: number }> = {};
      userWallets.forEach(wallet => {
        if (!byType[wallet.type]) {
          byType[wallet.type] = { count: 0, totalUsd: 0 };
        }
        byType[wallet.type].count++;
        byType[wallet.type].totalUsd += parseFloat(wallet.balanceUsd);
      });

      // Group by currency
      const byCurrency: Record<string, { count: number; totalNative: number; totalUsd: number }> = {};
      userWallets.forEach(wallet => {
        if (!byCurrency[wallet.currency]) {
          byCurrency[wallet.currency] = { count: 0, totalNative: 0, totalUsd: 0 };
        }
        byCurrency[wallet.currency].count++;
        byCurrency[wallet.currency].totalNative += parseFloat(wallet.balance);
        byCurrency[wallet.currency].totalUsd += parseFloat(wallet.balanceUsd);
      });

      return {
        totalWallets,
        activeWallets,
        totalCapitalUsd,
        byType,
        byCurrency
      };
    } catch (error) {
      this.logger.error('WalletRepository.getSummary failed', error as Error, { userId });
      throw error;
    }
  }

  // ========== Calibrations Methods ==========

  /**
   * Create calibration
   */
  async createCalibration(data: InsertCalibration): Promise<Calibration> {
    try {
      const [calibration] = await this.db
        .insert(calibrations)
        .values(data as any)
        .returning();

      this.logger.info('Calibration created', {
        calibrationId: calibration.id,
        walletId: calibration.walletId,
        difference: calibration.difference
      });

      return calibration;
    } catch (error) {
      this.logger.error('WalletRepository.createCalibration failed', error as Error);
      throw error;
    }
  }

  /**
   * Find calibrations by wallet
   */
  async findCalibrationsByWallet(walletId: number): Promise<Calibration[]> {
    try {
      return await this.db
        .select()
        .from(calibrations)
        .where(eq(calibrations.walletId, walletId))
        .orderBy(desc(calibrations.createdAt));
    } catch (error) {
      this.logger.error('WalletRepository.findCalibrationsByWallet failed', error as Error, { walletId });
      throw error;
    }
  }

  /**
   * Find calibrations by user
   */
  async findCalibrationsByUser(userId: number): Promise<Calibration[]> {
    try {
      return await this.db
        .select()
        .from(calibrations)
        .where(eq(calibrations.userId, userId))
        .orderBy(desc(calibrations.createdAt));
    } catch (error) {
      this.logger.error('WalletRepository.findCalibrationsByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Get latest calibration for wallet
   */
  async getLatestCalibration(walletId: number): Promise<Calibration | null> {
    try {
      const [calibration] = await this.db
        .select()
        .from(calibrations)
        .where(eq(calibrations.walletId, walletId))
        .orderBy(desc(calibrations.createdAt))
        .limit(1);

      return calibration || null;
    } catch (error) {
      this.logger.error('WalletRepository.getLatestCalibration failed', error as Error, { walletId });
      throw error;
    }
  }

  /**
   * Calculate total unaccounted expenses from calibrations
   */
  async getTotalUnaccountedExpenses(userId: number, period?: {
    startDate: string;
    endDate: string;
  }): Promise<number> {
    try {
      let query = this.db
        .select()
        .from(calibrations)
        .where(eq(calibrations.userId, userId));

      // Can add date filtering here if needed
      const userCalibrations = await query;

      const totalUnaccounted = userCalibrations.reduce(
        (sum, cal) => sum + Math.abs(parseFloat(cal.difference)),
        0
      );

      return totalUnaccounted;
    } catch (error) {
      this.logger.error('WalletRepository.getTotalUnaccountedExpenses failed', error as Error, { userId });
      throw error;
    }
  }
}
