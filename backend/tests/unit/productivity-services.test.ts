import { describe, expect, it, vi } from 'vitest';
import type { FocusSessionRow, TaskRow } from '@/db/schema';
import { ConflictError, NotFoundError } from '@/lib/errors';
import type { FocusSessionRepository } from '@/repositories/focus-session.repository';
import type { TaskRepository } from '@/repositories/task.repository';
import { createCalendarService } from '@/services/calendar.service';
import { createDashboardService } from '@/services/dashboard.service';
import { createFocusSessionService } from '@/services/focus-session.service';

function makeTask(overrides: Partial<TaskRow> = {}): TaskRow {
  const now = new Date('2026-12-19T10:00:00.000Z');
  return {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'user-a',
    title: 'Task',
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

function makeTaskRepo(overrides: Partial<TaskRepository> = {}): TaskRepository {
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

describe('DashboardService (FR-DASH-001..004)', () => {
  it('buckets completion trend strictly by completedAt in APP_TIMEZONE', async () => {
    // 2026-12-18T20:00:00Z is 2026-12-19 01:30 IST
    const completedRows = [
      makeTask({
        completed: true,
        completedAt: new Date('2026-12-18T20:00:00.000Z'),
        updatedAt: new Date('2026-12-19T15:00:00.000Z'),
      }),
      makeTask({
        id: '22222222-2222-4222-8222-222222222222',
        completed: true,
        completedAt: new Date('2026-12-19T05:00:00.000Z'),
      }),
    ];

    const repo = makeTaskRepo({
      countSummary: vi.fn().mockResolvedValue({ total: 5, pending: 3, completed: 2, overdue: 1 }),
      findCompletedBetween: vi.fn().mockResolvedValue(completedRows),
    });

    const summary = await createDashboardService(repo).getSummary(
      'user-a',
      { from: '2026-12-17', to: '2026-12-19' },
      'Asia/Kolkata',
      new Date('2026-12-19T10:00:00.000Z'),
    );

    expect(summary.counts).toEqual({ total: 5, pending: 3, completed: 2, overdue: 1 });
    expect(summary.completionTrend).toEqual([
      { date: '2026-12-17', completedCount: 0 },
      { date: '2026-12-18', completedCount: 0 },
      { date: '2026-12-19', completedCount: 2 },
    ]);
  });
});

describe('CalendarService (FR-VIEW-003, FR-VIEW-004)', () => {
  it('groups due tasks by local date and skips null dueDate', async () => {
    const t1 = makeTask({ dueDate: new Date('2026-12-19T20:00:00.000Z') }); // 2026-12-20 IST
    const tNull = makeTask({ id: '33333333-3333-4333-8333-333333333333', dueDate: null });
    const repo = makeTaskRepo({ findDueBetween: vi.fn().mockResolvedValue([t1, tNull]) });

    const res = await createCalendarService(repo).getTasksInRange(
      'user-a',
      { from: '2026-12-19', to: '2026-12-21' },
      'Asia/Kolkata',
    );

    expect(Object.keys(res.byDate)).toEqual(['2026-12-20']);
    expect(res.byDate['2026-12-20']).toHaveLength(1);
  });
});

describe('FocusSessionService (FR-FOCUS-004)', () => {
  it('validates referenced task ownership and rejects double completion', async () => {
    const runningSession: FocusSessionRow = {
      id: '44444444-4444-4444-8444-444444444444',
      userId: 'user-a',
      taskId: null,
      sessionType: 'FOCUS',
      status: 'RUNNING',
      durationSeconds: 1500,
      startedAt: new Date('2026-12-19T10:00:00.000Z'),
      endedAt: null,
    };

    const sessionRepo: FocusSessionRepository = {
      create: vi.fn().mockResolvedValue(runningSession),
      findById: vi
        .fn()
        .mockResolvedValueOnce({ ...runningSession, status: 'COMPLETED' }),
      updateStatus: vi.fn(),
      list: vi.fn().mockResolvedValue([runningSession]),
      getStats: vi.fn().mockResolvedValue({
        completedFocusSessions: 1,
        totalFocusSeconds: 1500,
        cancelledSessions: 0,
      }),
    };
    const taskRepo = makeTaskRepo({ findById: vi.fn().mockResolvedValue(null) });
    const service = createFocusSessionService(sessionRepo, taskRepo);

    await expect(
      service.start('user-a', {
        taskId: '11111111-1111-4111-8111-111111111111',
        sessionType: 'FOCUS',
        durationSeconds: 1500,
      }),
    ).rejects.toThrow(NotFoundError);

    await expect(
      service.finish('user-a', runningSession.id, { status: 'COMPLETED' }),
    ).rejects.toThrow(ConflictError);
  });
});
