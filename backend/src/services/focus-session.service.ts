import { ConflictError, NotFoundError } from '@/lib/errors';
import type { FocusSessionRecord as FocusSessionRow } from '@/lib/types';
import {
  focusSessionRepository,
  type FocusSessionRepository,
  type FocusSessionStats,
} from '@/repositories/focus-session.repository';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import type {
  CreateFocusSessionInput,
  ListFocusSessionsQuery,
  UpdateFocusSessionInput,
} from '@/validation/focus-session.schema';

export function createFocusSessionService(
  sessionRepo: FocusSessionRepository = focusSessionRepository,
  taskRepo: TaskRepository = taskRepository,
) {
  return {
    async start(
      userId: string,
      input: CreateFocusSessionInput,
      now: Date = new Date(),
    ): Promise<FocusSessionRow> {
      if (input.taskId) {
        const task = await taskRepo.findById(userId, input.taskId);
        if (!task) {
          throw new NotFoundError('Referenced task not found.');
        }
      }

      return sessionRepo.create(userId, {
        taskId: input.taskId ?? null,
        sessionType: input.sessionType ?? 'FOCUS',
        durationSeconds: input.durationSeconds,
        startedAt: now,
      });
    },

    async finish(
      userId: string,
      id: string,
      input: UpdateFocusSessionInput,
      now: Date = new Date(),
    ): Promise<FocusSessionRow> {
      const existing = await sessionRepo.findById(userId, id);
      if (!existing) {
        throw new NotFoundError('Focus session not found.');
      }
      if (existing.status !== 'RUNNING') {
        throw new ConflictError('Focus session is already finished.');
      }

      const endedAt = input.endedAt ? new Date(input.endedAt) : now;
      const updated = await sessionRepo.updateStatus(userId, id, input.status, endedAt);
      if (!updated) {
        throw new ConflictError('Focus session could not be updated.');
      }
      return updated;
    },

    async listWithStats(
      userId: string,
      query: Partial<ListFocusSessionsQuery> = {},
    ): Promise<{ sessions: FocusSessionRow[]; stats: FocusSessionStats }> {
      const [sessions, stats] = await Promise.all([
        sessionRepo.list(userId, {
          limit: query.limit ?? 30,
          status: query.status,
          sessionType: query.sessionType,
        }),
        sessionRepo.getStats(userId),
      ]);
      return { sessions, stats };
    },
  };
}

export const focusSessionService = createFocusSessionService();
export type FocusSessionService = ReturnType<typeof createFocusSessionService>;
