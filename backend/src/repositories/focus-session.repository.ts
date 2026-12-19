import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { getDb } from '@/db/client';
import {
  focusSessions,
  type FocusSessionRow,
  type FocusSessionStatus,
  type FocusSessionType,
} from '@/db/schema';
import type { DbExecutor } from '@/repositories/base';

export interface CreateFocusSessionRepoInput {
  taskId: string | null;
  sessionType: FocusSessionType;
  durationSeconds: number;
  startedAt: Date;
}

export interface FocusSessionListFilters {
  limit?: number;
  status?: FocusSessionStatus;
  sessionType?: FocusSessionType;
}

export interface FocusSessionStats {
  completedFocusSessions: number;
  totalFocusSeconds: number;
  cancelledSessions: number;
}

export const focusSessionRepository = {
  async create(
    userId: string,
    input: CreateFocusSessionRepoInput,
    db: DbExecutor = getDb(),
  ): Promise<FocusSessionRow> {
    const [row] = await db
      .insert(focusSessions)
      .values({
        userId,
        taskId: input.taskId,
        sessionType: input.sessionType,
        status: 'RUNNING',
        durationSeconds: input.durationSeconds,
        startedAt: input.startedAt,
        endedAt: null,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create focus session.');
    }
    return row;
  },

  async findById(
    userId: string,
    id: string,
    db: DbExecutor = getDb(),
  ): Promise<FocusSessionRow | null> {
    const [row] = await db
      .select()
      .from(focusSessions)
      .where(and(eq(focusSessions.id, id), eq(focusSessions.userId, userId)))
      .limit(1);
    return row ?? null;
  },

  async updateStatus(
    userId: string,
    id: string,
    status: 'COMPLETED' | 'CANCELLED',
    endedAt: Date,
    db: DbExecutor = getDb(),
  ): Promise<FocusSessionRow | null> {
    const [row] = await db
      .update(focusSessions)
      .set({ status, endedAt })
      .where(
        and(
          eq(focusSessions.id, id),
          eq(focusSessions.userId, userId),
          eq(focusSessions.status, 'RUNNING'),
        ),
      )
      .returning();
    return row ?? null;
  },

  async list(
    userId: string,
    filters: FocusSessionListFilters = {},
    db: DbExecutor = getDb(),
  ): Promise<FocusSessionRow[]> {
    const conditions: SQL[] = [eq(focusSessions.userId, userId)];
    if (filters.status) {
      conditions.push(eq(focusSessions.status, filters.status));
    }
    if (filters.sessionType) {
      conditions.push(eq(focusSessions.sessionType, filters.sessionType));
    }
    return db
      .select()
      .from(focusSessions)
      .where(and(...conditions))
      .orderBy(desc(focusSessions.startedAt))
      .limit(filters.limit ?? 30);
  },

  async getStats(userId: string, db: DbExecutor = getDb()): Promise<FocusSessionStats> {
    const [row] = await db
      .select({
        completedFocusSessions: sql<number>`COUNT(*) FILTER (WHERE ${focusSessions.sessionType} = 'FOCUS' AND ${focusSessions.status} = 'COMPLETED')::int`,
        totalFocusSeconds: sql<number>`COALESCE(SUM(${focusSessions.durationSeconds}) FILTER (WHERE ${focusSessions.sessionType} = 'FOCUS' AND ${focusSessions.status} = 'COMPLETED'), 0)::int`,
        cancelledSessions: sql<number>`COUNT(*) FILTER (WHERE ${focusSessions.status} = 'CANCELLED')::int`,
      })
      .from(focusSessions)
      .where(eq(focusSessions.userId, userId));

    return {
      completedFocusSessions: Number(row?.completedFocusSessions ?? 0),
      totalFocusSeconds: Number(row?.totalFocusSeconds ?? 0),
      cancelledSessions: Number(row?.cancelledSessions ?? 0),
    };
  },
};

export type FocusSessionRepository = typeof focusSessionRepository;
