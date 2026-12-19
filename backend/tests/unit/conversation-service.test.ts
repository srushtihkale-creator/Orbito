import { describe, expect, it, vi } from 'vitest';
import type { TaskRow } from '@/db/schema';
import type { ConversationRepository } from '@/repositories/conversation.repository';
import type { TaskRepository } from '@/repositories/task.repository';
import type { ToolCallLogRepository } from '@/repositories/tool-call-log.repository';
import { createAiProductivityService } from '@/services/ai-productivity.service';
import { createConversationService } from '@/services/conversation.service';
import type { SubtaskService } from '@/services/subtask.service';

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

describe('ConversationService (FR-CONV-001..007)', () => {
  it('auto-titles on first user message and caps history length', async () => {
    const conv = {
      id: 'c1',
      userId: 'user-a',
      title: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const convRepo: ConversationRepository = {
      create: vi.fn().mockResolvedValue(conv),
      findById: vi.fn().mockResolvedValue(conv),
      list: vi.fn(),
      updateTitle: vi.fn().mockResolvedValue({ ...conv, title: 'Hello' }),
      touchUpdatedAt: vi.fn(),
      delete: vi.fn(),
      addMessage: vi.fn().mockResolvedValue({ id: 'm1', role: 'user', parts: [] }),
      listMessages: vi.fn(),
      listRecentMessages: vi.fn().mockResolvedValue([]),
    };
    const logRepo: ToolCallLogRepository = {
      insertMany: vi.fn().mockResolvedValue([]),
      listByConversation: vi.fn().mockResolvedValue([]),
    };

    const service = createConversationService(convRepo, logRepo);
    await service.appendMessage('user-a', 'c1', 'user', [{ type: 'text', text: 'Plan my day' }], 'Plan my day');
    expect(convRepo.updateTitle).toHaveBeenCalledWith('user-a', 'c1', 'Plan my day');

    await service.loadHistory('user-a', 'c1', 30);
    expect(convRepo.listRecentMessages).toHaveBeenCalledWith('c1', 30);
  });
});

describe('AiProductivityService (FR-AIPROD-001..007)', () => {
  it('builds grounded daily planner and weekly review datasets', async () => {
    const now = new Date('2026-12-19T10:00:00.000Z'); // Saturday in Asia/Kolkata
    const overdue = makeTask({ id: 't1', dueDate: new Date('2026-12-18T05:00:00.000Z'), priority: 'LOW' });
    const dueToday = makeTask({ id: 't2', dueDate: new Date('2026-12-19T12:00:00.000Z'), priority: 'MEDIUM' });
    const high = makeTask({ id: 't3', dueDate: null, priority: 'HIGH' });
    const completedThisWeek = makeTask({
      id: 't4',
      completed: true,
      completedAt: new Date('2026-12-16T10:00:00.000Z'),
    });

    const taskRepo: TaskRepository = {
      findById: vi.fn(),
      findMany: vi.fn(),
      findPending: vi.fn().mockResolvedValue([overdue, dueToday, high]),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findSubtasksByParent: vi.fn(),
      getNextSubtaskSortOrder: vi.fn(),
      countSummary: vi.fn(),
      findCompletedBetween: vi.fn().mockResolvedValue([completedThisWeek]),
      findDueBetween: vi.fn(),
    };
    const subtaskService = {
      create: vi.fn().mockResolvedValue(makeTask({ id: 's1', parentTaskId: 't1' })),
      listByParent: vi.fn().mockResolvedValue([]),
    } as unknown as SubtaskService;

    const service = createAiProductivityService(taskRepo, subtaskService);
    const planner = await service.buildDailyPlannerData('user-a', 5, 'Asia/Kolkata', now);
    expect(planner.overdueTasks.map((t) => t.id)).toEqual(['t1']);
    expect(planner.dueTodayTasks.map((t) => t.id)).toEqual(['t2']);
    expect(planner.highPriorityTasks.map((t) => t.id)).toEqual(['t3']);

    const weekly = await service.buildWeeklyReviewData('user-a', undefined, 'Asia/Kolkata', now);
    expect(weekly.weekStart).toBe('2026-12-14'); // Monday
    expect(weekly.weekEnd).toBe('2026-12-20'); // Sunday
    expect(weekly.completedCount).toBe(1);
    expect(weekly.overdueCount).toBe(1);

    const saved = await service.saveBreakdownSubtasks('user-a', 't1', {
      subtasks: [{ title: 'Sub A', priority: 'MEDIUM' }],
    });
    expect(saved).toHaveLength(1);
    expect(subtaskService.create).toHaveBeenCalledWith('user-a', 't1', {
      title: 'Sub A',
      priority: 'MEDIUM',
    });
  });
});
