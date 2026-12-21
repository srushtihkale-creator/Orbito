import { ConflictError, NotFoundError } from '@/lib/errors';
import type {
  PendingActionRecord as PendingActionRow,
  PendingActionStatus,
  TaskRecord as TaskRow,
} from '@/lib/types';
import {
  confirmationRepository,
  type ConfirmationRepository,
} from '@/repositories/confirmation.repository';
import { taskService as defaultTaskService, type TaskService } from '@/services/task.service';

export const DEFAULT_CONFIRMATION_TTL_MS = 10 * 60 * 1000;

export interface DeleteTaskConfirmationResult {
  status: 'confirmation_required';
  confirmationId: string;
  actionType: 'DELETE_TASK';
  summary: string;
  expiresAt: string;
}

export function createConfirmationService(
  repo: ConfirmationRepository = confirmationRepository,
  tasks: TaskService = defaultTaskService,
) {
  async function requirePendingAction(
    userId: string,
    id: string,
    now: Date,
  ): Promise<PendingActionRow> {
    const action = await repo.findById(userId, id);
    if (!action) {
      throw new NotFoundError('Pending confirmation not found.');
    }
    if (action.status === 'EXPIRED') {
      throw new ConflictError('This confirmation has expired.');
    }
    if (action.status !== 'PENDING') {
      throw new ConflictError('This confirmation has already been resolved.');
    }
    if (action.expiresAt.getTime() <= now.getTime()) {
      await repo.markExpiredIfStale(userId, id, now);
      throw new ConflictError('This confirmation has expired.');
    }
    return action;
  }

  return {
    /**
     * Creates a single-use, user-bound pending action for destructive delete (FR-SAFE-001, FR-SAFE-002).
     * Does NOT delete the task.
     */
    async createDeleteConfirmation(
      userId: string,
      conversationId: string | null,
      taskId: string,
      now: Date = new Date(),
    ): Promise<DeleteTaskConfirmationResult> {
      const task = await tasks.getById(userId, taskId);
      const expiresAt = new Date(now.getTime() + DEFAULT_CONFIRMATION_TTL_MS);

      const action = await repo.create({
        userId,
        conversationId,
        actionType: 'DELETE_TASK',
        payload: { taskId: task.id, title: task.title },
        expiresAt,
      });

      return {
        status: 'confirmation_required',
        confirmationId: action.id,
        actionType: 'DELETE_TASK',
        summary: `Delete task "${task.title}"`,
        expiresAt: action.expiresAt.toISOString(),
      };
    },

    async confirm(
      userId: string,
      id: string,
      now: Date = new Date(),
    ): Promise<{ action: PendingActionRow; deletedTask: TaskRow }> {
      await requirePendingAction(userId, id, now);
      const resolved = await repo.resolveAtomically(userId, id, 'CONFIRMED', now);
      if (!resolved) {
        await repo.markExpiredIfStale(userId, id, now);
        throw new ConflictError('This confirmation is no longer pending.');
      }

      const payload = resolved.payload as { taskId?: unknown };
      if (resolved.actionType !== 'DELETE_TASK' || typeof payload.taskId !== 'string') {
        throw new ConflictError('Unsupported pending action payload.');
      }

      const deletedTask = await tasks.delete(userId, payload.taskId);
      return { action: resolved, deletedTask };
    },

    async cancel(
      userId: string,
      id: string,
      now: Date = new Date(),
    ): Promise<{ action: PendingActionRow }> {
      await requirePendingAction(userId, id, now);
      const resolved = await repo.resolveAtomically(userId, id, 'CANCELLED', now);
      if (!resolved) {
        await repo.markExpiredIfStale(userId, id, now);
        throw new ConflictError('This confirmation is no longer pending.');
      }
      return { action: resolved };
    },

    async getStatusesByConversation(
      userId: string,
      conversationId: string,
      now: Date = new Date(),
    ): Promise<Record<string, PendingActionStatus>> {
      const actions = await repo.listByConversation(userId, conversationId);
      const statuses: Record<string, PendingActionStatus> = {};
      for (const action of actions) {
        const effectiveStatus: PendingActionStatus =
          action.status === 'PENDING' && action.expiresAt.getTime() <= now.getTime()
            ? 'EXPIRED'
            : action.status;
        statuses[action.id] = effectiveStatus;
      }
      return statuses;
    },
  };
}

export const confirmationService = createConfirmationService();
export type ConfirmationService = ReturnType<typeof createConfirmationService>;
