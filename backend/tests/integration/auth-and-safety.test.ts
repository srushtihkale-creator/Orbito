import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkDatabaseHealth, createDb } from '@/db/client';
import { focusSessions, pendingActions, tasks, users } from '@/db/schema';
import { ConflictError, NotFoundError, UnauthorizedError } from '@/lib/errors';
import { hashSessionToken } from '@/lib/password';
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
import { createConfirmationService } from '@/services/confirmation.service';
import { createConversationService } from '@/services/conversation.service';
import { createDashboardService } from '@/services/dashboard.service';
import { createFocusSessionService } from '@/services/focus-session.service';
import { createSubtaskService } from '@/services/subtask.service';
import { createTaskService } from '@/services/task.service';
import { getTestDatabaseUrl } from './setup';

const EMAIL_A = 'int-sec-alice@example.com';
const EMAIL_B = 'int-sec-bob@example.com';

describe('integration: auth, DB constraints, confirmations, and productivity edge cases (orbito_test)', () => {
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
  const focusSvc = createFocusSessionService(focusRepo, taskRepo);
  const convSvc = createConversationService(convRepo, logRepo);
  const confSvc = createConfirmationService(confRepo, taskSvc);

  let userAId = '';
  let userBId = '';

  beforeAll(async () => {
    await db.delete(users).where(eq(users.email, EMAIL_A));
    await db.delete(users).where(eq(users.email, EMAIL_B));

    const alice = await authSvc.signup({
      name: 'Sec Alice',
      email: EMAIL_A,
      password: 'StrongPassword123!',
    });
    const bob = await authSvc.signup({
      name: 'Sec Bob',
      email: EMAIL_B,
      password: 'StrongPassword456!',
    });
    userAId = alice.user.id;
    userBId = bob.user.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, EMAIL_A));
    await db.delete(users).where(eq(users.email, EMAIL_B));
    await pool.end();
  });

  it('verifies real database health ping on orbito_test', async () => {
    const health = await checkDatabaseHealth(db);
    expect(health.ok).toBe(true);
  });

  it('handles full auth lifecycle: duplicate signup, login, session hash, expiry, logout', async () => {
    await expect(
      authSvc.signup({ name: 'Dup', email: EMAIL_A.toUpperCase(), password: 'StrongPassword123!' }),
    ).rejects.toThrow(ConflictError);

    await expect(
      authSvc.login({ email: EMAIL_A, password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      authSvc.login({ email: 'nobody@example.com', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedError);

    const loginRes = await authSvc.login({ email: EMAIL_A, password: 'StrongPassword123!' });
    expect((loginRes.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

    const valid = await authSvc.verifySessionToken(loginRes.token);
    expect(valid?.user.id).toBe(userAId);

    // Expired token is rejected
    const expiredToken = await authSvc.verifySessionToken(
      loginRes.token,
      new Date(loginRes.expiresAt.getTime() + 1000),
    );
    expect(expiredToken).toBeNull();

    // Token stored only as SHA-256 hash in DB
    const storedHash = await authRepo.findValidSessionByTokenHash(
      hashSessionToken(loginRes.token),
      new Date(),
    );
    expect(storedHash?.user.id).toBe(userAId);
    expect(
      await authRepo.findValidSessionByTokenHash(loginRes.token, new Date()),
    ).toBeNull();

    await authSvc.logout(loginRes.token);
    expect(await authSvc.verifySessionToken(loginRes.token)).toBeNull();
  });

  it('enforces PostgreSQL check constraints and single-level subtasks', async () => {
    const task = await taskSvc.create(userAId, { title: 'Root task', priority: 'HIGH' });

    // Self-parent check constraint enforced by PostgreSQL
    await expect(
      db.update(tasks).set({ parentTaskId: task.id }).where(eq(tasks.id, task.id)),
    ).rejects.toThrow();

    // Nested subtask rejected by SubtaskService
    const sub = await subtaskSvc.create(userAId, task.id, {
      title: 'Child task',
      priority: 'MEDIUM',
    });
    await expect(
      subtaskSvc.create(userAId, sub.id, { title: 'Grandchild', priority: 'LOW' }),
    ).rejects.toThrow(ConflictError);

    // Focus session positive duration check constraint enforced by PostgreSQL
    await expect(
      db.insert(focusSessions).values({
        userId: userAId,
        sessionType: 'FOCUS',
        status: 'RUNNING',
        durationSeconds: 0,
      }),
    ).rejects.toThrow();

    // Cleanup
    await taskSvc.delete(userAId, task.id);
  });

  it('enforces confirmation cancel, expiry, replay prevention, and cross-user isolation', async () => {
    const task = await taskSvc.create(userAId, { title: 'Delete me safely', priority: 'MEDIUM' });
    const conv = await convSvc.create(userAId);

    // Cancel keeps task alive and rejects replay
    const toCancel = await confSvc.createDeleteConfirmation(userAId, conv.id, task.id);
    await expect(confSvc.cancel(userBId, toCancel.confirmationId)).rejects.toThrow(NotFoundError);
    const cancelled = await confSvc.cancel(userAId, toCancel.confirmationId);
    expect(cancelled.action.status).toBe('CANCELLED');
    await expect(confSvc.cancel(userAId, toCancel.confirmationId)).rejects.toThrow(ConflictError);
    await expect(confSvc.confirm(userAId, toCancel.confirmationId)).rejects.toThrow(ConflictError);
    expect((await taskSvc.getById(userAId, task.id)).id).toBe(task.id);

    // Expiry marks EXPIRED and refuses deletion
    const toExpire = await confSvc.createDeleteConfirmation(
      userAId,
      conv.id,
      task.id,
      new Date('2026-12-19T10:00:00.000Z'),
    );
    await expect(
      confSvc.confirm(userAId, toExpire.confirmationId, new Date('2026-12-19T10:15:00.000Z')),
    ).rejects.toThrow(ConflictError);
    const [expiredRow] = await db
      .select()
      .from(pendingActions)
      .where(eq(pendingActions.id, toExpire.confirmationId));
    expect(expiredRow?.status).toBe('EXPIRED');

    // Confirm deletes once and rejects replay
    const toConfirm = await confSvc.createDeleteConfirmation(userAId, conv.id, task.id);
    await confSvc.confirm(userAId, toConfirm.confirmationId);
    await expect(confSvc.confirm(userAId, toConfirm.confirmationId)).rejects.toThrow(ConflictError);
    await expect(taskSvc.getById(userAId, task.id)).rejects.toThrow(NotFoundError);

    await convSvc.delete(userAId, conv.id);
  });

  it('tracks completed_at reopen, dashboard trend, focus double-finish, and foreign task isolation', async () => {
    const t = await taskSvc.create(userAId, { title: 'Trend task', priority: 'LOW' });
    const doneTime = new Date('2026-12-17T08:00:00.000Z');
    await taskSvc.complete(userAId, t.id, doneTime);

    // Update title later — trend must still count on completedAt day (2026-12-17), not today!
    await taskSvc.update(userAId, t.id, { title: 'Trend task renamed' }, new Date('2026-12-19T10:00:00.000Z'));
    const dash = await dashboardSvc.getSummary(
      userAId,
      { from: '2026-12-16', to: '2026-12-19' },
      'Asia/Kolkata',
      new Date('2026-12-19T10:00:00.000Z'),
    );
    expect(dash.completionTrend).toEqual([
      { date: '2026-12-16', completedCount: 0 },
      { date: '2026-12-17', completedCount: 1 },
      { date: '2026-12-18', completedCount: 0 },
      { date: '2026-12-19', completedCount: 0 },
    ]);

    // Reopening clears completedAt
    const reopened = await taskSvc.update(userAId, t.id, { completed: false });
    expect(reopened.completed).toBe(false);
    expect(reopened.completedAt).toBeNull();

    // Focus session ownership + double-finish rejection
    await expect(
      focusSvc.start(userBId, { taskId: t.id, sessionType: 'FOCUS', durationSeconds: 900 }),
    ).rejects.toThrow(NotFoundError);
    const fs = await focusSvc.start(userAId, {
      taskId: t.id,
      sessionType: 'FOCUS',
      durationSeconds: 900,
    });
    await focusSvc.finish(userAId, fs.id, { status: 'COMPLETED' });
    await expect(
      focusSvc.finish(userAId, fs.id, { status: 'CANCELLED' }),
    ).rejects.toThrow(ConflictError);

    await taskSvc.delete(userAId, t.id);
  });
});
