import { and, asc, desc, eq, gte, ilike, isNotNull, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { tasks, type TaskPriority, type TaskRow } from '@/db/schema';
import type { DbExecutor } from '@/repositories/base';

export interface TaskQueryFilters {
  status?: 'all' | 'pending' | 'completed';
  priority?: TaskPriority;
  dueBefore?: Date;
  dueAfter?: Date;
  q?: string;
  sortBy?: 'dueDate' | 'priority' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  includeSubtasks?: boolean;
}

export interface CreateTaskRepoInput {
  title: string;
  description?: string | null;
  dueDate?: Date | null;
  priority: TaskPriority;
  parentTaskId?: string | null;
  sortOrder?: number;
}

export interface UpdateTaskRepoInput {
  title?: string;
  description?: string | null;
  dueDate?: Date | null;
  priority?: TaskPriority;
  completed?: boolean;
  completedAt?: Date | null;
  sortOrder?: number;
  updatedAt: Date;
}

export interface TaskSummaryCounts {
  total: number;
  pending: number;
  completed: number;
  overdue: number;
}

function escapeLikePattern(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

function buildOrderBy(sortBy: TaskQueryFilters['sortBy'], sortOrder: TaskQueryFilters['sortOrder']) {
  const direction = sortOrder === 'asc' ? asc : desc;
  switch (sortBy) {
    case 'dueDate':
      return sortOrder === 'asc'
        ? [sql`${tasks.dueDate} ASC NULLS LAST`, desc(tasks.createdAt)]
        : [sql`${tasks.dueDate} DESC NULLS LAST`, desc(tasks.createdAt)];
    case 'priority': {
      const priorityRank = sql<number>`CASE ${tasks.priority} WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 WHEN 'LOW' THEN 1 ELSE 0 END`;
      return [direction(priorityRank), desc(tasks.createdAt)];
    }
    case 'createdAt':
    default:
      return [direction(tasks.createdAt)];
  }
}

export const taskRepository = {
  async findById(userId: string, id: string, db: DbExecutor = getDb()): Promise<TaskRow | null> {
    const [row] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .limit(1);
    return row ?? null;
  },

  async findMany(
    userId: string,
    filters: TaskQueryFilters = {},
    db: DbExecutor = getDb(),
  ): Promise<TaskRow[]> {
    const conditions: SQL[] = [eq(tasks.userId, userId)];

    if (!filters.includeSubtasks) {
      conditions.push(isNull(tasks.parentTaskId));
    }
    if (filters.status === 'pending') {
      conditions.push(eq(tasks.completed, false));
    } else if (filters.status === 'completed') {
      conditions.push(eq(tasks.completed, true));
    }
    if (filters.priority) {
      conditions.push(eq(tasks.priority, filters.priority));
    }
    if (filters.dueBefore) {
      conditions.push(lte(tasks.dueDate, filters.dueBefore));
    }
    if (filters.dueAfter) {
      conditions.push(gte(tasks.dueDate, filters.dueAfter));
    }
    if (filters.q && filters.q.length > 0) {
      const pattern = `%${escapeLikePattern(filters.q)}%`;
      const searchCond = or(ilike(tasks.title, pattern), ilike(tasks.description, pattern));
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const orderBy = buildOrderBy(filters.sortBy, filters.sortOrder);
    return db
      .select()
      .from(tasks)
      .where(and(...conditions))
      .orderBy(...orderBy)
      .limit(filters.limit ?? 100);
  },

  async findPending(
    userId: string,
    limit = 50,
    db: DbExecutor = getDb(),
  ): Promise<TaskRow[]> {
    return db
      .select()
      .from(tasks)
      .where(
        and(eq(tasks.userId, userId), isNull(tasks.parentTaskId), eq(tasks.completed, false)),
      )
      .orderBy(sql`${tasks.dueDate} ASC NULLS LAST`, desc(tasks.createdAt))
      .limit(limit);
  },

  async create(
    userId: string,
    input: CreateTaskRepoInput,
    db: DbExecutor = getDb(),
  ): Promise<TaskRow> {
    const now = new Date();
    const [row] = await db
      .insert(tasks)
      .values({
        userId,
        title: input.title,
        description: input.description ?? null,
        dueDate: input.dueDate ?? null,
        priority: input.priority,
        parentTaskId: input.parentTaskId ?? null,
        sortOrder: input.sortOrder ?? 0,
        completed: false,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create task row.');
    }
    return row;
  },

  async update(
    userId: string,
    id: string,
    patch: UpdateTaskRepoInput,
    db: DbExecutor = getDb(),
  ): Promise<TaskRow | null> {
    const [row] = await db
      .update(tasks)
      .set(patch)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();
    return row ?? null;
  },

  async delete(userId: string, id: string, db: DbExecutor = getDb()): Promise<TaskRow | null> {
    const [row] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();
    return row ?? null;
  },

  async findSubtasksByParent(
    userId: string,
    parentTaskId: string,
    db: DbExecutor = getDb(),
  ): Promise<TaskRow[]> {
    return db
      .select()
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.parentTaskId, parentTaskId)))
      .orderBy(asc(tasks.sortOrder), asc(tasks.createdAt));
  },

  async getNextSubtaskSortOrder(
    userId: string,
    parentTaskId: string,
    db: DbExecutor = getDb(),
  ): Promise<number> {
    const [row] = await db
      .select({
        maxOrder: sql<number | null>`MAX(${tasks.sortOrder})`,
      })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.parentTaskId, parentTaskId)));
    return row?.maxOrder !== null && row?.maxOrder !== undefined ? Number(row.maxOrder) + 1 : 0;
  },

  async countSummary(
    userId: string,
    now: Date,
    db: DbExecutor = getDb(),
  ): Promise<TaskSummaryCounts> {
    const [row] = await db
      .select({
        total: sql<number>`COUNT(*)::int`,
        pending: sql<number>`COUNT(*) FILTER (WHERE ${tasks.completed} = false)::int`,
        completed: sql<number>`COUNT(*) FILTER (WHERE ${tasks.completed} = true)::int`,
        overdue: sql<number>`COUNT(*) FILTER (WHERE ${tasks.completed} = false AND ${tasks.dueDate} IS NOT NULL AND ${tasks.dueDate} < ${now.toISOString()}::timestamptz)::int`,
      })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), isNull(tasks.parentTaskId)));

    return {
      total: Number(row?.total ?? 0),
      pending: Number(row?.pending ?? 0),
      completed: Number(row?.completed ?? 0),
      overdue: Number(row?.overdue ?? 0),
    };
  },

  async findCompletedBetween(
    userId: string,
    startUtc: Date,
    endUtc: Date,
    db: DbExecutor = getDb(),
  ): Promise<TaskRow[]> {
    return db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          isNull(tasks.parentTaskId),
          eq(tasks.completed, true),
          isNotNull(tasks.completedAt),
          gte(tasks.completedAt, startUtc),
          lte(tasks.completedAt, endUtc),
        ),
      )
      .orderBy(asc(tasks.completedAt));
  },

  async findDueBetween(
    userId: string,
    startUtc: Date,
    endUtc: Date,
    db: DbExecutor = getDb(),
  ): Promise<TaskRow[]> {
    return db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          isNull(tasks.parentTaskId),
          isNotNull(tasks.dueDate),
          gte(tasks.dueDate, startUtc),
          lte(tasks.dueDate, endUtc),
        ),
      )
      .orderBy(asc(tasks.dueDate), desc(tasks.createdAt));
  },
};

export type TaskRepository = typeof taskRepository;
