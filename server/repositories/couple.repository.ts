/**
 * Couple Repository
 * Handles couples and partner invites operations
 */

import { eq, and, or, sql } from 'drizzle-orm';
import { BaseRepository } from './base.repository.js';
import {
  couples,
  userInvites,
  type Couple,
  type InsertCouple,
  type UpdateCouple,
  type UserInvite,
  type InsertUserInvite,
  type UpdateUserInvite,
} from '@shared/schema';

export class CoupleRepository extends BaseRepository<Couple, InsertCouple, UpdateCouple> {
  protected getTable() {
    return couples;
  }

  protected getRepositoryName(): string {
    return 'CoupleRepository';
  }

  /**
   * Find couple by user ID
   * A user can only belong to one couple
   */
  async findByUser(userId: number): Promise<Couple | null> {
    try {
      const [couple] = await this.db
        .select()
        .from(couples)
        .where(
          or(
            eq(couples.userAId, userId),
            eq(couples.userBId, userId)
          )
        )
        .limit(1);

      return couple || null;
    } catch (error) {
      this.logger.error('CoupleRepository.findByUser failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Check if user is in a couple
   */
  async isUserInCouple(userId: number): Promise<boolean> {
    const couple = await this.findByUser(userId);
    return couple !== null;
  }

  /**
   * Get partner user ID for a user
   */
  async getPartnerUserId(userId: number): Promise<number | null> {
    try {
      const couple = await this.findByUser(userId);
      
      if (!couple) {
        return null;
      }

      // Return the other user's ID
      return couple.userAId === userId ? couple.userBId : couple.userAId;
    } catch (error) {
      this.logger.error('CoupleRepository.getPartnerUserId failed', error as Error, { userId });
      throw error;
    }
  }

  /**
   * Create couple from two users
   */
  async createCouple(userAId: number, userBId: number): Promise<Couple> {
    try {
      // Check if either user is already in a couple
      const userACouple = await this.findByUser(userAId);
      const userBCouple = await this.findByUser(userBId);

      if (userACouple) {
        throw new Error(`User ${userAId} is already in a couple`);
      }

      if (userBCouple) {
        throw new Error(`User ${userBId} is already in a couple`);
      }

      const [couple] = await this.db
        .insert(couples)
        .values({
          userAId,
          userBId
        } as any)
        .returning();

      this.logger.info('Couple created', {
        coupleId: couple.id,
        userAId,
        userBId
      });

      return couple;
    } catch (error) {
      this.logger.error('CoupleRepository.createCouple failed', error as Error, {
        userAId,
        userBId
      });
      throw error;
    }
  }

  /**
   * Dissolve couple (soft delete or hard delete)
   */
  async dissolveCouple(coupleId: number): Promise<void> {
    try {
      await this.delete(coupleId);

      this.logger.info('Couple dissolved', { coupleId });
    } catch (error) {
      this.logger.error('CoupleRepository.dissolveCouple failed', error as Error, { coupleId });
      throw error;
    }
  }

  // ========== User Invites Methods ==========

  /**
   * Create user invite
   */
  async createInvite(data: InsertUserInvite): Promise<UserInvite> {
    try {
      const [invite] = await this.db
        .insert(userInvites)
        .values(data as any)
        .returning();

      this.logger.info('User invite created', {
        inviteId: invite.id,
        token: invite.token
      });

      return invite;
    } catch (error) {
      this.logger.error('CoupleRepository.createInvite failed', error as Error);
      throw error;
    }
  }

  /**
   * Find invite by token
   */
  async findInviteByToken(token: string): Promise<UserInvite | null> {
    try {
      const [invite] = await this.db
        .select()
        .from(userInvites)
        .where(eq(userInvites.token, token))
        .limit(1);

      return invite || null;
    } catch (error) {
      this.logger.error('CoupleRepository.findInviteByToken failed', error as Error, { token });
      throw error;
    }
  }

  /**
   * Find pending invites by inviter
   */
  async findPendingInvitesByInviter(inviterUserId: number): Promise<UserInvite[]> {
    try {
      return await this.db
        .select()
        .from(userInvites)
        .where(
          and(
            eq(userInvites.inviterUserId, inviterUserId),
            eq(userInvites.status, 'pending')
          )
        );
    } catch (error) {
      this.logger.error('CoupleRepository.findPendingInvitesByInviter failed', error as Error, {
        inviterUserId
      });
      throw error;
    }
  }

  /**
   * Accept invite
   */
  async acceptInvite(token: string): Promise<UserInvite> {
    try {
      const invite = await this.findInviteByToken(token);

      if (!invite) {
        throw new Error('Invite not found');
      }

      if (invite.status !== 'pending') {
        throw new Error(`Invite is ${invite.status}`);
      }

      if (new Date(invite.expiresAt) < new Date()) {
        throw new Error('Invite has expired');
      }

      const [updated] = await this.db
        .update(userInvites)
        .set({
          status: 'accepted',
          acceptedAt: new Date()
        })
        .where(eq(userInvites.token, token))
        .returning();

      this.logger.info('User invite accepted', {
        inviteId: invite.id
      });

      return updated;
    } catch (error) {
      this.logger.error('CoupleRepository.acceptInvite failed', error as Error, { token });
      throw error;
    }
  }

  /**
   * Expire old pending invites
   */
  async expireOldInvites(): Promise<number> {
    try {
      const result = await this.db
        .update(userInvites)
        .set({ status: 'expired' })
        .where(
          and(
            eq(userInvites.status, 'pending'),
            sql`${userInvites.expiresAt} < NOW()`
          )
        )
        .returning();

      const count = result.length;

      this.logger.info('Old invites expired', { count });

      return count;
    } catch (error) {
      this.logger.error('CoupleRepository.expireOldInvites failed', error as Error);
      throw error;
    }
  }
}
