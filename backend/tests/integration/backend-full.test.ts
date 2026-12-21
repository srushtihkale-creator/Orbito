import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '@/db/client';
import { conversations, tasks, users } from '@/db/schema';
import { authRepository, type AuthRepository } from '@/repositories/auth.repository';
import {
  confirmationRepository,
  type ConfirmationRepository,
} from '@/repositories/confirmation.repository';
import {
  conversationRepository,
  type ConversationRepository,
} from '@/repositories/conversation.repository';
import {
  focusSessionRepository,
  type FocusSessionRepository,
} from '@/repositories/focus-session.repository';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import {
  toolCallLogRepository,
  type ToolCallLogRepository,
} from '@/repositories/tool-call-log.repository';
import { createAuthService } from '@/services/auth.service';
import { createCalendarService } from '@/services/calendar.service';
import { createConfirmationService } from '@/services/confirmation.service';
import { createConversationService } from '@/services/conversation.service';
import { createDashboardService } from '@/services/dashboard.service';
import { createFocusSessionService } from '@/services/focus-session.service';
import { createSubtaskService } from '@/services/subtask.service';
import { createTaskService } from '@/services/task.service';
import { getTestDatabaseUrl } from './setup';

const EXPECTED_TABLES = [
  'users',
  'sessions',
  'tasks',
  'focus_sessions',
  'conversations',
  'messages',
  'pending_actions',
  'tool_call_logs',
];

describe('full backend integration suite (orbito_test)', () => {
  const { db, pool } = createDb(getTestDatabaseUrl());

  const taskRepo: TaskRepository = {
    findById: (u, id) => taskRepository.findById(u, id, db),
    findMany: (u, f) => taskRepository.findMany(u, f, db),
    findPending: (u, l) => taskRepository.findPending(u, l, db),
    create: (u, i) => taskRepository.create(u, i, db),
    update: (u, id, p) => taskRepository.update(u, id, p, db),
    delete: (u, id) => taskRepository.delete(u, id, db),
    findSubtasksByParent: (u, pid) => taskRepository.findSubtasksByParent(u, pid, db),
    getNextSubtaskSortOrder: (u, pid) => taskRepository.getNextSubtaskSortOrder(u, pid, db),
    countSummary: (u, now) => taskRepository.countSummary(u, now, db),
    findCompletedBetween: (u, s, e) => taskRepository.findCompletedBetween(u, s, e, db),
    findDueBetween: (u, s, e) => taskRepository.findDueBetween(u, s, e, db),
  };

  const authRepo: AuthRepository = {
    createUser: (i) => authRepository.createUser(i, db),
    findUserByEmail: (e) => authRepository.findUserByEmail(e, db),
    findPublicUserById: (id) => authRepository.findPublicUserById(id, db),
    createSession: (i) => authRepository.createSession(i, db),
    findValidSessionByTokenHash: (h, n) => authRepository.findValidSessionByTokenHash(h, n, db),
    deleteSessionByTokenHash: (h) => authRepository.deleteSessionByTokenHash(h, db),
    deleteExpiredSessions: (n) => authRepository.deleteExpiredSessions(n, db),
  };

  const convRepo: ConversationRepository = {
    create: (u, t) => conversationRepository.create(u, t, db),
    findById: (u, id) => conversationRepository.findById(u, id, db),
    list: (u) => conversationRepository.list(u, db),
    updateTitle: (u, id, t) => conversationRepository.updateTitle(u, id, t, db),
    touchUpdatedAt: (u, id, n) => conversationRepository.touchUpdatedAt(u, id, n, db),
    delete: (u, id) => conversationRepository.delete(u, id, db),
    addMessage: (cid, r, p) => conversationRepository.addMessage(cid, r, p, db),
    listMessages: (cid) => conversationRepository.listMessages(cid, db),
    listRecentMessages: (cid, l) => conversationRepository.listRecentMessages(cid, l, db),
  };

  const confRepo: ConfirmationRepository = {
    create: (i) => confirmationRepository.create(i, db),
    findById: (u, id) => confirmationRepository.findById(u, id, db),
    listByConversation: (u, cid) => confirmationRepository.listByConversation(u, cid, db),
    resolveAtomically: (u, id, s, n) => confirmationRepository.resolveAtomically(u, id, s, n, db),
    markExpiredIfStale: (u, id, n) => confirmationRepository.markExpiredIfStale(u, id, n, db),
  };

  const logRepo: ToolCallLogRepository = {
    insertMany: (rows) => toolCallLogRepository.insertMany(rows, db),
    listByConversation: (u, cid) => toolCallLogRepository.listByConversation(u, cid, db),
  };

  const focusRepo: FocusSessionRepository = {
    create: (u, i) => focusSessionRepository.create(u, i, db),
    findById: (u, id) => focusSessionRepository.findById(u, id, db),
    updateStatus: (u, id, s, e) => focusSessionRepository.updateStatus(u, id, s, e, db),
    list: (u, f) => focusSessionRepository.list(u, f, db),
    getStats: (u) => focusSessionRepository.getStats(u, db),
  };

  const authSvc = createAuthService(authRepo);
  const taskSvc = createTaskService(taskRepo);
  const subtaskSvc = createSubtaskService(taskRepo);
  const dashboardSvc = createDashboardService(taskRepo);
  const calendarSvc = createCalendarService(taskRepo);
  const focusSvc = createFocusSessionService(focusRepo, taskRepo);
  const convSvc = createConversationService(convRepo, logRepo);
  const confSvc = createConfirmationService(confRepo, taskSvc);

  let userAId = '';
  let userBId = '';

  beforeAll(async () => {
    await db.delete(users).where(eq(users.email, 'int-alice@example.com'));
    await db.delete(users).where(eq(users.email, 'int-bob@example.com'));

    const alice = await authSvc.signup({
      name: 'Alice',
      email: 'int-alice@example.com',
      password: 'StrongPassword123!',
    });
    const bob = await authSvc.signup({
      name: 'Bob',
      email: 'int-bob@example.com',
      password: 'StrongPassword456!',
    });
    userAId = alice.user.id;
    userBId = bob.user.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, 'int-alice@example.com'));
    await db.delete(users).where(eq(users.email, 'int-bob@example.com'));
    await pool.end();
  });

  it('has all 8 migrated tables', async () => {
    const res = await db.execute<{ table_name: string }>(sql`
      SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'
    `);
    const names = new Set(res.rows.map((r) => r.table_name));
    for (const table of EXPECTED_TABLES) {
      expect(names.has(table)).toBe(true);
    }
  });

  it('enforces task CRUD, filters, idempotent completion, subtasks, and cross-user isolation', async () => {
    const parentA = await taskSvc.create(userAId, {
      title: 'Alice Launch',
      priority: 'HIGH',
      dueDate: '2026-12-20T10:00:00.000Z',
    });
    const unscheduledA = await taskSvc.create(userAId, {
      title: 'Alice Unscheduled',
      priority: 'LOW',
    });
    await taskSvc.create(userBId, {
      title: 'Bob Secret Task',
      priority: 'HIGH',
    });

    const sub1 = await subtaskSvc.create(userAId, parentA.id, {
      title: 'Step 1',
      priority: 'MEDIUM',
    });
    const sub2 = await subtaskSvc.create(userAId, parentA.id, {
      title: 'Step 2',
      priority: 'MEDIUM',
    });
    expect(sub1.sortOrder).toBe(0);
    expect(sub2.sortOrder).toBe(1);

    await subtaskSvc.update(userAId, sub1.id, { completed: true });
    const parentAfterSub = await taskSvc.getById(userAId, parentA.id);
    expect(parentAfterSub.completed).toBe(false);

    const bobList = await taskSvc.list(userBId, { status: 'all' });
    expect(bobList.map((t) => t.title)).toEqual(['Bob Secret Task']);
    await expect(taskSvc.getById(userBId, parentA.id)).rejects.toThrow();
    await expect(subtaskSvc.listByParent(userBId, parentA.id)).rejects.toThrow();

    const cal = await calendarSvc.getTasksInRange(
      userAId,
      { from: '2026-12-19', to: '2026-12-22' },
      'Asia/Kolkata',
    );
    expect(cal.tasks.map((t) => t.id)).toEqual([parentA.id]);
    expect(cal.tasks.some((t) => t.id === unscheduledA.id)).toBe(false);

    const completedOnce = await taskSvc.complete(userAId, unscheduledA.id);
    const completedTwice = await taskSvc.complete(userAId, unscheduledA.id);
    expect(completedOnce.completedAt?.toISOString()).toBe(completedTwice.completedAt?.toISOString());

    const dash = await dashboardSvc.getSummary(userAId, { days: 7 }, 'Asia/Kolkata');
    expect(dash.counts.total).toBe(2);
    expect(dash.counts.completed).toBe(1);
    expect(dash.counts.pending).toBe(1);

    const fs = await focusSvc.start(userAId, {
      taskId: parentA.id,
      sessionType: 'FOCUS',
      durationSeconds: 1500,
    });
    const finished = await focusSvc.finish(userAId, fs.id, { status: 'COMPLETED' });
    expect(finished.status).toBe('COMPLETED');

    const conv = await convSvc.create(userAId);
    await convSvc.appendMessage(userAId, conv.id, 'user', [{ type: 'text', text: 'Hello' }], 'Hello');
    await convSvc.recordToolCallLogs(userAId, conv.id, null, [
      {
        stepIndex: 0,
        toolName: 'getPendingTasks',
        arguments: {},
        result: { ok: true, data: [] },
        status: 'success',
        durationMs: 5,
      },
    ]);
    const trace = await convSvc.getTrace(userAId, conv.id);
    expect(trace).toHaveLength(1);
    await expect(convSvc.getTrace(userBId, conv.id)).rejects.toThrow();

    const pending = await confSvc.createDeleteConfirmation(userAId, conv.id, parentA.id);
    expect((await taskSvc.getById(userAId, parentA.id)).id).toBe(parentA.id);
    await expect(confSvc.confirm(userBId, pending.confirmationId)).rejects.toThrow();
    await confSvc.confirm(userAId, pending.confirmationId);
    await expect(taskSvc.getById(userAId, parentA.id)).rejects.toThrow();
    const remainingSubs = await db.select().from(tasks).where(eq(tasks.parentTaskId, parentA.id));
    expect(remainingSubs).toHaveLength(0);

    await convSvc.delete(userAId, conv.id);
    const remainingConvs = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conv.id));
    expect(remainingConvs).toHaveLength(0);
  });
});
