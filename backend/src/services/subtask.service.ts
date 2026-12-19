import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import type { TaskRecord as TaskRow } from '@/lib/types';
import type { CreateSubtaskInput, UpdateSubtaskInput } from '@/validation/subtask.schema';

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

export function createSubtaskService(repo: TaskRepository = taskRepository) {
  async function requireTopLevelParent(userId: string, parentTaskId: string): Promise<TaskRow> {
    const parent = await repo.findById(userId, parentTaskId);
    if (!parent) {
      throw new NotFoundError('Parent task not found.');
    }
    if (parent.parentTaskId !== null) {
      throw new ConflictError('Nested subtasks are not supported. Choose a top-level parent task.');
    }
    return parent;
  }

  async function requireSubtask(userId: string, subtaskId: string): Promise<TaskRow> {
    const row = await repo.findById(userId, subtaskId);
    if (!row || row.parentTaskId === null) {
      throw new NotFoundError('Subtask not found.');
    }
    return row;
  }

  return {
    async listByParent(userId: string, parentTaskId: string): Promise<TaskRow[]> {
      await requireTopLevelParent(userId, parentTaskId);
      return repo.findSubtasksByParent(userId, parentTaskId);
    },

    async create(
      userId: string,
      parentTaskId: string,
      input: CreateSubtaskInput,
    ): Promise<TaskRow> {
      await requireTopLevelParent(userId, parentTaskId);
      const sortOrder =
        input.sortOrder !== undefined
          ? input.sortOrder
          : await repo.getNextSubtaskSortOrder(userId, parentTaskId);

      return repo.create(userId, {
        title: input.title,
        description: input.description ?? null,
        dueDate: parseOptionalDueDate(input.dueDate) ?? null,
        priority: input.priority ?? 'MEDIUM',
        parentTaskId,
        sortOrder,
      });
    },

    async getById(userId: string, subtaskId: string): Promise<TaskRow> {
      return requireSubtask(userId, subtaskId);
    },

    async update(
      userId: string,
      subtaskId: string,
      input: UpdateSubtaskInput,
      now: Date = new Date(),
    ): Promise<TaskRow> {
      const existing = await requireSubtask(userId, subtaskId);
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
      if (input.sortOrder !== undefined) {
        patch.sortOrder = input.sortOrder;
      }
      if (input.completed !== undefined) {
        // Subtask completion is tracked independently from the parent (FR-SUBTASK-004).
        patch.completed = input.completed;
        patch.completedAt = input.completed ? (existing.completedAt ?? now) : null;
      }

      const updated = await repo.update(userId, subtaskId, patch);
      if (!updated) {
        throw new NotFoundError('Subtask not found.');
      }
      return updated;
    },

    async delete(userId: string, subtaskId: string): Promise<TaskRow> {
      await requireSubtask(userId, subtaskId);
      const deleted = await repo.delete(userId, subtaskId);
      if (!deleted) {
        throw new NotFoundError('Subtask not found.');
      }
      return deleted;
    },
  };
}

export const subtaskService = createSubtaskService();
export type SubtaskService = ReturnType<typeof createSubtaskService>;
