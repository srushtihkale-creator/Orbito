import { describe, expect, it, vi } from 'vitest';
import type { PendingActionRow, TaskRow } from '@/db/schema';
import { ConflictError, NotFoundError } from '@/lib/errors';
import type { ConfirmationRepository } from '@/repositories/confirmation.repository';
import { createConfirmationService } from '@/services/confirmation.service';
import type { TaskService } from '@/services/task.service';

const TASK_ID = '11111111-1111-4111-8111-111111111111';
const ACTION_ID = '55555555-5555-4555-8555-555555555555';

function makeTask(): TaskRow {
  const now = new Date('2026-12-19T10:00:00.000Z');
  return {
    id: TASK_ID,
    userId: 'user-a',
    title: 'Important report',
    description: null,
    completed: false,
    completedAt: null,
    parentTaskId: null,
    sortOrder: 0,
    dueDate: null,
    priority: 'HIGH',
    createdAt: now,
    updatedAt: now,
  };
}

function makeAction(overrides: Partial<PendingActionRow> = {}): PendingActionRow {
  return {
    id: ACTION_ID,
    userId: 'user-a',
    conversationId: null,
    actionType: 'DELETE_TASK',
    payload: { taskId: TASK_ID, title: 'Important report' },
    status: 'PENDING',
    createdAt: new Date('2026-12-19T10:00:00.000Z'),
    expiresAt: new Date('2026-12-19T10:10:00.000Z'),
    resolvedAt: null,
    ...overrides,
  };
}

describe('ConfirmationService (FR-SAFE-001, FR-SAFE-002)', () => {
  it('creates pending delete confirmation without deleting the task', async () => {
    const taskService = {
      getById: vi.fn().mockResolvedValue(makeTask()),
      delete: vi.fn(),
    } as unknown as TaskService;
    const repo: ConfirmationRepository = {
      create: vi.fn().mockResolvedValue(makeAction()),
      findById: vi.fn(),
      listByConversation: vi.fn().mockResolvedValue([]),
      resolveAtomically: vi.fn(),
      markExpiredIfStale: vi.fn(),
    };

    const res = await createConfirmationService(repo, taskService).createDeleteConfirmation(
      'user-a',
      null,
      TASK_ID,
      new Date('2026-12-19T10:00:00.000Z'),
    );

    expect(res.status).toBe('confirmation_required');
    expect(res.confirmationId).toBe(ACTION_ID);
    expect(taskService.delete).not.toHaveBeenCalled();
  });

  it('deletes task only when confirmed and blocks expiry/reuse/foreign access', async () => {
    const taskService = {
      getById: vi.fn().mockResolvedValue(makeTask()),
      delete: vi.fn().mockResolvedValue(makeTask()),
    } as unknown as TaskService;
    const repo: ConfirmationRepository = {
      create: vi.fn(),
      findById: vi
        .fn()
        .mockResolvedValueOnce(makeAction())
        .mockResolvedValueOnce(makeAction({ status: 'CONFIRMED' }))
        .mockResolvedValueOnce(makeAction({ expiresAt: new Date('2026-12-19T09:59:00.000Z') }))
        .mockResolvedValueOnce(null),
      listByConversation: vi.fn().mockResolvedValue([
        makeAction({ id: 'a-confirmed', status: 'CONFIRMED' }),
        makeAction({ id: 'a-stale', status: 'PENDING', expiresAt: new Date('2026-12-19T09:59:00.000Z') }),
        makeAction({ id: 'a-live', status: 'PENDING', expiresAt: new Date('2026-12-19T10:15:00.000Z') }),
      ]),
      resolveAtomically: vi.fn().mockResolvedValue(makeAction({ status: 'CONFIRMED' })),
      markExpiredIfStale: vi.fn(),
    };
    const service = createConfirmationService(repo, taskService);
    const now = new Date('2026-12-19T10:05:00.000Z');

    const confirmed = await service.confirm('user-a', ACTION_ID, now);
    expect(confirmed.action.status).toBe('CONFIRMED');
    expect(taskService.delete).toHaveBeenCalledWith('user-a', TASK_ID);

    await expect(service.confirm('user-a', ACTION_ID, now)).rejects.toThrow(ConflictError);
    await expect(service.confirm('user-a', ACTION_ID, now)).rejects.toThrow(ConflictError);
    expect(repo.markExpiredIfStale).toHaveBeenCalledTimes(1);
    await expect(service.confirm('user-b', ACTION_ID, now)).rejects.toThrow(NotFoundError);

    const statuses = await service.getStatusesByConversation('user-a', 'conv-1', now);
    expect(statuses).toEqual({
      'a-confirmed': 'CONFIRMED',
      'a-stale': 'EXPIRED',
      'a-live': 'PENDING',
    });
  });
});
