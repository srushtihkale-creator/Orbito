import { and, eq, gt, lte } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { pendingActions, type PendingActionRow } from '@/db/schema';
import type { DbExecutor } from '@/repositories/base';

export interface CreatePendingActionRepoInput {
  userId: string;
  conversationId: string | null;
  actionType: string;
  payload: Record<string, unknown>;
  expiresAt: Date;
}

export const confirmationRepository = {
  async create(
    input: CreatePendingActionRepoInput,
    db: DbExecutor = getDb(),
  ): Promise<PendingActionRow> {
    const [row] = await db
      .insert(pendingActions)
      .values({
        userId: input.userId,
        conversationId: input.conversationId,
        actionType: input.actionType,
        payload: input.payload,
        status: 'PENDING',
        createdAt: new Date(),
        expiresAt: input.expiresAt,
        resolvedAt: null,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create pending action.');
    }
    return row;
  },

  async findById(
    userId: string,
    id: string,
    db: DbExecutor = getDb(),
  ): Promise<PendingActionRow | null> {
    const [row] = await db
      .select()
      .from(pendingActions)
      .where(and(eq(pendingActions.id, id), eq(pendingActions.userId, userId)))
      .limit(1);
    return row ?? null;
  },

  async listByConversation(
    userId: string,
    conversationId: string,
    db: DbExecutor = getDb(),
  ): Promise<PendingActionRow[]> {
    return db
      .select()
      .from(pendingActions)
      .where(
        and(
          eq(pendingActions.userId, userId),
          eq(pendingActions.conversationId, conversationId),
        ),
      );
  },

  /**
   * Atomically resolves a pending action only if it belongs to the user,
   * is still PENDING, and has not expired.
   */
  async resolveAtomically(
    userId: string,
    id: string,
    nextStatus: 'CONFIRMED' | 'CANCELLED',
    now: Date,
    db: DbExecutor = getDb(),
  ): Promise<PendingActionRow | null> {
    const [row] = await db
      .update(pendingActions)
      .set({
        status: nextStatus,
        resolvedAt: now,
      })
      .where(
        and(
          eq(pendingActions.id, id),
          eq(pendingActions.userId, userId),
          eq(pendingActions.status, 'PENDING'),
          gt(pendingActions.expiresAt, now),
        ),
      )
      .returning();
    return row ?? null;
  },

  async markExpiredIfStale(
    userId: string,
    id: string,
    now: Date,
    db: DbExecutor = getDb(),
  ): Promise<void> {
    await db
      .update(pendingActions)
      .set({ status: 'EXPIRED', resolvedAt: now })
      .where(
        and(
          eq(pendingActions.id, id),
          eq(pendingActions.userId, userId),
          eq(pendingActions.status, 'PENDING'),
          lte(pendingActions.expiresAt, now),
        ),
      );
  },
};

export type ConfirmationRepository = typeof confirmationRepository;
