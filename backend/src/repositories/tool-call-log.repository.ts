import { and, asc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { toolCallLogs, type ToolCallLogRow } from '@/db/schema';
import type { DbExecutor } from '@/repositories/base';

export interface CreateToolCallLogInput {
  userId: string;
  conversationId: string | null;
  messageId: string | null;
  stepIndex: number;
  toolName: string;
  arguments: unknown;
  result: unknown;
  status: 'success' | 'error';
  durationMs: number;
}

export const toolCallLogRepository = {
  async insertMany(
    rows: CreateToolCallLogInput[],
    db: DbExecutor = getDb(),
  ): Promise<ToolCallLogRow[]> {
    if (rows.length === 0) {
      return [];
    }
    return db
      .insert(toolCallLogs)
      .values(
        rows.map((row) => ({
          userId: row.userId,
          conversationId: row.conversationId,
          messageId: row.messageId,
          stepIndex: row.stepIndex,
          toolName: row.toolName,
          arguments: row.arguments,
          result: row.result,
          status: row.status,
          durationMs: row.durationMs,
          createdAt: new Date(),
        })),
      )
      .returning();
  },

  async listByConversation(
    userId: string,
    conversationId: string,
    db: DbExecutor = getDb(),
  ): Promise<ToolCallLogRow[]> {
    return db
      .select()
      .from(toolCallLogs)
      .where(
        and(eq(toolCallLogs.userId, userId), eq(toolCallLogs.conversationId, conversationId)),
      )
      .orderBy(asc(toolCallLogs.createdAt), asc(toolCallLogs.stepIndex));
  },
};

export type ToolCallLogRepository = typeof toolCallLogRepository;
