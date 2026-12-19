import { describe, expect, it, vi } from 'vitest';
import type { TaskRow } from '@/db/schema';
import { NotFoundError } from '@/lib/errors';
import type { TaskRepository } from '@/repositories/task.repository';
import { createTaskService } from '@/services/task.service';

function makeTask(overrides: Partial<TaskRow> = {}): TaskRow {
  const now = new Date('2026-12-19T10:00:00.000Z');
  return {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'user-a',
    title: 'Sample task',
    description: null,
    completed: false,
    completedAt: null,
    parentTaskId: null,
    sortOrder: 0,
    dueDate: null,
    priority: 'MEDIUM',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeMockRepo(overrides: Partial<TaskRepository> = {}): TaskRepository {
  return {
    findById: vi.fn(),
    findMany: vi.fn(),
    findPending: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    findSubtasksByParent: vi.fn(),
    getNextSubtaskSortOrder: vi.fn(),
    countSummary: vi.fn(),
    findCompletedBetween: vi.fn(),
    findDueBetween: vi.fn(),
    ...overrides,
  };
}

describe('TaskService (FR-TASK-001..010, FR-DB-004)', () => {
  it('creates a top-level task with parsed dueDate and default priority', async () => {
    const created = makeTask({ title: 'Buy milk', priority: 'HIGH' });
    const repo = makeMockRepo({ create: vi.fn().mockResolvedValue(created) });
    const service = createTaskService(repo);

    const result = await service.create('user-a', {
      title: 'Buy milk',
      priority: 'HIGH',
      dueDate: '2026-12-20T09:00:00.000Z',
    });

    expect(result).toEqual(created);
    expect(repo.create).toHaveBeenCalledWith('user-a', {
      title: 'Buy milk',
      description: null,
      dueDate: new Date('2026-12-20T09:00:00.000Z'),
      priority: 'HIGH',
      parentTaskId: null,
      sortOrder: 0,
    });
  });

  it('throws NotFoundError when reading or deleting a missing/foreign task', async () => {
    const repo = makeMockRepo({
      findById: vi.fn().mockResolvedValue(null),
      delete: vi.fn().mockResolvedValue(null),
    });
    const service = createTaskService(repo);

    await expect(service.getById('user-b', '11111111-1111-4111-8111-111111111111')).rejects.toThrow(
      NotFoundError,
    );
    await expect(service.delete('user-b', '11111111-1111-4111-8111-111111111111')).rejects.toThrow(
      NotFoundError,
    );
  });

  it('sets completedAt when completing and clears it when reopening via update', async () => {
    const now = new Date('2026-12-19T12:00:00.000Z');
    const pendingTask = makeTask();
    const completedTask = makeTask({ completed: true, completedAt: now, updatedAt: now });
    const reopenedTask = makeTask({ completed: false, completedAt: null, updatedAt: now });

    const update = vi
      .fn()
      .mockResolvedValueOnce(completedTask)
      .mockResolvedValueOnce(reopenedTask);
    const findById = vi
      .fn()
      .mockResolvedValueOnce(pendingTask)
      .mockResolvedValueOnce(completedTask)
      .mockResolvedValueOnce(completedTask);

    const repo = makeMockRepo({ findById, update });
    const service = createTaskService(repo);

    const done = await service.complete('user-a', pendingTask.id, now);
    expect(done.completed).toBe(true);
    expect(done.completedAt).toEqual(now);

    // Repeating complete is idempotent and does not call update again (FR-TASK-006).
    const repeat = await service.complete('user-a', pendingTask.id, new Date('2026-12-20T00:00:00Z'));
    expect(repeat).toEqual(completedTask);
    expect(update).toHaveBeenCalledTimes(1);

    // Reopening clears completedAt (FR-DB-004).
    const reopened = await service.update('user-a', pendingTask.id, { completed: false }, now);
    expect(reopened.completed).toBe(false);
    expect(reopened.completedAt).toBeNull();
  });

  it('forwards filters and clears dueDate when null is sent', async () => {
    const task = makeTask({ dueDate: new Date('2026-12-20T00:00:00.000Z') });
    const repo = makeMockRepo({
      findMany: vi.fn().mockResolvedValue([task]),
      findPending: vi.fn().mockResolvedValue([task]),
      findById: vi.fn().mockResolvedValue(task),
      update: vi.fn().mockResolvedValue(makeTask({ dueDate: null })),
    });
    const service = createTaskService(repo);

    await service.list('user-a', { status: 'pending', priority: 'HIGH', q: 'report', limit: 25 });
    expect(repo.findMany).toHaveBeenCalledWith(
      'user-a',
      expect.objectContaining({ status: 'pending', priority: 'HIGH', q: 'report', limit: 25 }),
    );

    const updated = await service.update('user-a', task.id, { dueDate: null });
    expect(updated.dueDate).toBeNull();

    const pending = await service.getPending('user-a', 10);
    expect(pending).toHaveLength(1);
    expect(repo.findPending).toHaveBeenCalledWith('user-a', 10);
  });
});
