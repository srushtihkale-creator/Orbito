import { describe, expect, it, vi } from 'vitest';
import type { TaskRow } from '@/db/schema';
import { ConflictError, NotFoundError } from '@/lib/errors';
import type { TaskRepository } from '@/repositories/task.repository';
import { createSubtaskService } from '@/services/subtask.service';

const PARENT_ID = '11111111-1111-4111-8111-111111111111';
const SUB_ID = '22222222-2222-4222-8222-222222222222';

function makeRow(overrides: Partial<TaskRow> = {}): TaskRow {
  const now = new Date('2026-12-19T10:00:00.000Z');
  return {
    id: PARENT_ID,
    userId: 'user-a',
    title: 'Parent',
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
    getNextSubtaskSortOrder: vi.fn().mockResolvedValue(2),
    countSummary: vi.fn(),
    findCompletedBetween: vi.fn(),
    findDueBetween: vi.fn(),
    ...overrides,
  };
}

describe('SubtaskService (FR-SUBTASK-001..005)', () => {
  it('assigns next sortOrder when creating a subtask under a valid parent', async () => {
    const parent = makeRow();
    const child = makeRow({ id: SUB_ID, parentTaskId: PARENT_ID, title: 'Step 1', sortOrder: 2 });
    const repo = makeMockRepo({
      findById: vi.fn().mockResolvedValue(parent),
      create: vi.fn().mockResolvedValue(child),
    });
    const service = createSubtaskService(repo);

    const created = await service.create('user-a', PARENT_ID, { title: 'Step 1', priority: 'MEDIUM' });
    expect(created.sortOrder).toBe(2);
    expect(repo.create).toHaveBeenCalledWith(
      'user-a',
      expect.objectContaining({ parentTaskId: PARENT_ID, sortOrder: 2 }),
    );
  });

  it('rejects nested subtasks and foreign parents', async () => {
    const repoNested = makeMockRepo({
      findById: vi.fn().mockResolvedValue(makeRow({ id: SUB_ID, parentTaskId: PARENT_ID })),
    });
    await expect(
      createSubtaskService(repoNested).create('user-a', SUB_ID, {
        title: 'Grandchild',
        priority: 'LOW',
      }),
    ).rejects.toThrow(ConflictError);

    const repoForeign = makeMockRepo({ findById: vi.fn().mockResolvedValue(null) });
    await expect(
      createSubtaskService(repoForeign).create('user-b', PARENT_ID, {
        title: 'Hijack',
        priority: 'LOW',
      }),
    ).rejects.toThrow(NotFoundError);
  });

  it('rejects top-level tasks when accessed via subtask endpoints', async () => {
    const repo = makeMockRepo({ findById: vi.fn().mockResolvedValue(makeRow()) });
    await expect(createSubtaskService(repo).getById('user-a', PARENT_ID)).rejects.toThrow(
      NotFoundError,
    );
  });

  it('updates subtask completion independently from parent', async () => {
    const now = new Date('2026-12-19T12:00:00.000Z');
    const sub = makeRow({ id: SUB_ID, parentTaskId: PARENT_ID });
    const updatedSub = makeRow({
      id: SUB_ID,
      parentTaskId: PARENT_ID,
      completed: true,
      completedAt: now,
    });
    const repo = makeMockRepo({
      findById: vi.fn().mockResolvedValue(sub),
      update: vi.fn().mockResolvedValue(updatedSub),
    });

    const result = await createSubtaskService(repo).update('user-a', SUB_ID, { completed: true }, now);
    expect(result.completed).toBe(true);
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledWith(
      'user-a',
      SUB_ID,
      expect.objectContaining({ completed: true, completedAt: now }),
    );
  });
});
