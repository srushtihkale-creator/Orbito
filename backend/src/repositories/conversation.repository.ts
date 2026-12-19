import { and, asc, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { conversations, messages, type ConversationRow, type MessageRow } from '@/db/schema';
import type { DbExecutor } from '@/repositories/base';

export const conversationRepository = {
  async create(
    userId: string,
    title: string | null = null,
    db: DbExecutor = getDb(),
  ): Promise<ConversationRow> {
    const now = new Date();
    const [row] = await db
      .insert(conversations)
      .values({
        userId,
        title,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create conversation.');
    }
    return row;
  },

  async findById(
    userId: string,
    id: string,
    db: DbExecutor = getDb(),
  ): Promise<ConversationRow | null> {
    const [row] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
      .limit(1);
    return row ?? null;
  },

  async list(userId: string, db: DbExecutor = getDb()): Promise<ConversationRow[]> {
    return db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt));
  },

  async updateTitle(
    userId: string,
    id: string,
    title: string,
    db: DbExecutor = getDb(),
  ): Promise<ConversationRow | null> {
    const [row] = await db
      .update(conversations)
      .set({ title, updatedAt: new Date() })
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
      .returning();
    return row ?? null;
  },

  async touchUpdatedAt(
    userId: string,
    id: string,
    now: Date = new Date(),
    db: DbExecutor = getDb(),
  ): Promise<void> {
    await db
      .update(conversations)
      .set({ updatedAt: now })
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
  },

  async delete(
    userId: string,
    id: string,
    db: DbExecutor = getDb(),
  ): Promise<ConversationRow | null> {
    const [row] = await db
      .delete(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
      .returning();
    return row ?? null;
  },

  async addMessage(
    conversationId: string,
    role: 'user' | 'assistant',
    parts: unknown,
    db: DbExecutor = getDb(),
  ): Promise<MessageRow> {
    const [row] = await db
      .insert(messages)
      .values({
        conversationId,
        role,
        parts,
        createdAt: new Date(),
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create message.');
    }
    return row;
  },

  async listMessages(conversationId: string, db: DbExecutor = getDb()): Promise<MessageRow[]> {
    return db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));
  },

  async listRecentMessages(
    conversationId: string,
    limit: number,
    db: DbExecutor = getDb(),
  ): Promise<MessageRow[]> {
    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(limit);
    return rows.reverse();
  },
};

export type ConversationRepository = typeof conversationRepository;
