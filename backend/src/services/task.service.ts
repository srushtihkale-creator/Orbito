import { NotFoundError, ValidationError } from '@/lib/errors';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import type { TaskRecord as TaskRow } from '@/lib/types';
import type { CreateTaskInput, ListTasksQuery, UpdateTaskInput } from '@/validation/task.schema';

function parseOptionalDueDate(raw: string | null | undefined): Date | null | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (raw === null) {
    return null;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('Invalid dueDate value.');
  }
  return parsed;
}

export function createTaskService(repo: TaskRepository = taskRepository) {
  return {
    async create(userId: string, input: CreateTaskInput): Promise<TaskRow> {
      const dueDate = parseOptionalDueDate(input.dueDate) ?? null;
      return repo.create(userId, {
        title: input.title,
        description: input.description ?? null,
        dueDate,
        priority: input.priority ?? 'MEDIUM',
        parentTaskId: null,
        sortOrder: 0,
      });
    },

    async list(userId: string, query: Partial<ListTasksQuery> = {}): Promise<TaskRow[]> {
      return repo.findMany(userId, {
        status: query.status ?? 'all',
        priority: query.priority,
        dueBefore: query.dueBefore ? new Date(query.dueBefore) : undefined,
        dueAfter: query.dueAfter ? new Date(query.dueAfter) : undefined,
        q: query.q,
        sortBy: query.sortBy ?? 'createdAt',
        sortOrder: query.sortOrder ?? 'desc',
        limit: query.limit ?? 100,
        includeSubtasks: query.includeSubtasks ?? false,
      });
    },

    async getById(userId: string, id: string): Promise<TaskRow> {
      const task = await repo.findById(userId, id);
      if (!task) {
        throw new NotFoundError('Task not found.');
      }
      return task;
    },

    async update(
      userId: string,
      id: string,
      input: UpdateTaskInput,
      now: Date = new Date(),
    ): Promise<TaskRow> {
      const existing = await repo.findById(userId, id);
      if (!existing) {
        throw new NotFoundError('Task not found.');
      }

      const patch: Parameters<TaskRepository['update']>[2] = {
        updatedAt: now,
      };

      if (input.title !== undefined) {
        patch.title = input.title;
      }
      if (input.description !== undefined) {
        patch.description = input.description;
      }
      if (input.dueDate !== undefined) {
        patch.dueDate = parseOptionalDueDate(input.dueDate) ?? null;
      }
      if (input.priority !== undefined) {
        patch.priority = input.priority;
      }
      if (input.completed !== undefined) {
        patch.completed = input.completed;
        patch.completedAt = input.completed ? (existing.completedAt ?? now) : null;
      }

      const updated = await repo.update(userId, id, patch);
      if (!updated) {
        throw new NotFoundError('Task not found.');
      }
      return updated;
    },

    async delete(userId: string, id: string): Promise<TaskRow> {
      const deleted = await repo.delete(userId, id);
      if (!deleted) {
        throw new NotFoundError('Task not found.');
      }
      return deleted;
    },

    /**
     * Idempotently marks a task as completed (FR-TASK-006, FR-DB-004).
     */
    async complete(userId: string, id: string, now: Date = new Date()): Promise<TaskRow> {
      const existing = await repo.findById(userId, id);
      if (!existing) {
        throw new NotFoundError('Task not found.');
      }
      if (existing.completed) {
        return existing;
      }
      const updated = await repo.update(userId, id, {
        completed: true,
        completedAt: now,
        updatedAt: now,
      });
      if (!updated) {
        throw new NotFoundError('Task not found.');
      }
      return updated;
    },

    async getPending(userId: string, limit = 50): Promise<TaskRow[]> {
      return repo.findPending(userId, limit);
    },
  };
}

export const taskService = createTaskService();
export type TaskService = ReturnType<typeof createTaskService>;
