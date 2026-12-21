import { describe, expect, it, vi } from 'vitest';
import { GET as getMe } from '@/app/api/auth/me/route';
import { POST as loginRoute } from '@/app/api/auth/login/route';
import { POST as signupRoute } from '@/app/api/auth/signup/route';
import { GET as getTasks, POST as createTask } from '@/app/api/tasks/route';
import { GET as getTaskById } from '@/app/api/tasks/[id]/route';
import { GET as getDashboard } from '@/app/api/dashboard/route';
import { GET as getCalendar } from '@/app/api/calendar/route';
import { GET as getDailyPlanner } from '@/app/api/ai/daily-planner/route';
import { POST as breakdownRoute } from '@/app/api/tasks/[id]/breakdown/route';
import { GET as getConversations } from '@/app/api/conversations/route';
import { GET as getConversationById } from '@/app/api/conversations/[id]/route';
import { POST as chatRoute } from '@/app/api/chat/route';
import { POST as confirmRoute } from '@/app/api/confirmations/[id]/confirm/route';
import { authService } from '@/services/auth.service';
import { confirmationService } from '@/services/confirmation.service';
import { conversationService } from '@/services/conversation.service';
import { taskService } from '@/services/task.service';
import { aiProductivityService } from '@/services/ai-productivity.service';
import * as agentModel from '@/agent/model';
import * as agentRunner from '@/agent/run-agent';
import { ModelUnavailableError } from '@/lib/errors';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('API authentication and security controls (FR-AUTH-002..005, FR-TASK-008..009)', () => {
  it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
    vi.spyOn(authService, 'verifySessionToken').mockResolvedValue(null);

    const endpoints: Array<() => Promise<Response>> = [
      () => getMe(new Request('http://localhost:3000/api/auth/me')),
      () => getTasks(new Request('http://localhost:3000/api/tasks')),
      () =>
        createTask(
          new Request('http://localhost:3000/api/tasks', {
            method: 'POST',
            body: JSON.stringify({ title: 'Sneaky' }),
          }),
        ),
      () => getDashboard(new Request('http://localhost:3000/api/dashboard')),
      () =>
        getCalendar(
          new Request('http://localhost:3000/api/calendar?from=2026-12-01&to=2026-12-31'),
        ),
      () => getConversations(new Request('http://localhost:3000/api/conversations')),
      () =>
        chatRoute(
          new Request('http://localhost:3000/api/chat', {
            method: 'POST',
            body: JSON.stringify({ message: 'hi' }),
          }),
        ),
      () =>
        confirmRoute(
          new Request(`http://localhost:3000/api/confirmations/${VALID_UUID}/confirm`, {
            method: 'POST',
          }),
          { params: Promise.resolve({ id: VALID_UUID }) },
        ),
    ];

    for (const call of endpoints) {
      const res = await call();
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('ignores client-supplied userId and passes verified session userId to TaskService', async () => {
    vi.spyOn(authService, 'verifySessionToken').mockResolvedValue({
      sessionId: 'sess-1',
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'session-user-123',
        email: 'alice@example.com',
        name: 'Alice',
        createdAt: new Date(),
      },
    });
    const createSpy = vi.spyOn(taskService, 'create').mockResolvedValue({
      id: VALID_UUID,
      userId: 'session-user-123',
      title: 'Legit task',
      description: null,
      completed: false,
      completedAt: null,
      parentTaskId: null,
      sortOrder: 0,
      dueDate: null,
      priority: 'MEDIUM',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await createTask(
      new Request('http://localhost:3000/api/tasks', {
        method: 'POST',
        headers: {
          cookie: 'orbito_session=valid_session_token_value',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Legit task',
          userId: 'attacker-spoofed-id',
        }),
      }),
    );

    expect(res.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith(
      'session-user-123',
      expect.objectContaining({ title: 'Legit task' }),
    );
  });

  it('returns 400 VALIDATION_ERROR for malformed UUID and invalid JSON', async () => {
    vi.spyOn(authService, 'verifySessionToken').mockResolvedValue({
      sessionId: 'sess-1',
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'session-user-123',
        email: 'alice@example.com',
        name: 'Alice',
        createdAt: new Date(),
      },
    });

    const badUuidRes = await getTaskById(
      new Request('http://localhost:3000/api/tasks/not-a-uuid', {
        headers: { cookie: 'orbito_session=valid_session_token_value' },
      }),
      { params: Promise.resolve({ id: 'not-a-uuid' }) },
    );
    expect(badUuidRes.status).toBe(400);
    expect((await badUuidRes.json()).error.code).toBe('VALIDATION_ERROR');

    const badJsonRes = await createTask(
      new Request('http://localhost:3000/api/tasks', {
        method: 'POST',
        headers: { cookie: 'orbito_session=valid_session_token_value' },
        body: '{invalid-json',
      }),
    );
    expect(badJsonRes.status).toBe(400);
    expect((await badJsonRes.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('sets HttpOnly SameSite=Lax cookie on signup/login and never leaks passwordHash', async () => {
    const expiresAt = new Date(Date.now() + 86_400_000);
    vi.spyOn(authService, 'signup').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'new@example.com',
        name: 'New User',
        createdAt: new Date(),
      },
      token: 'opaque_session_token_123456',
      expiresAt,
    });
    vi.spyOn(authService, 'login').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'new@example.com',
        name: 'New User',
        createdAt: new Date(),
      },
      token: 'opaque_session_token_abcdef',
      expiresAt,
    });

    const signupRes = await signupRoute(
      new Request('http://localhost:3000/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: 'New User',
          email: 'new@example.com',
          password: 'StrongPassword123',
        }),
      }),
    );
    expect(signupRes.status).toBe(201);
    const setCookie = signupRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('orbito_session=');
    expect(setCookie.toLowerCase()).toContain('httponly');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');
    const signupBody = await signupRes.json();
    expect(signupBody.user.passwordHash).toBeUndefined();

    const loginRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: 'new@example.com',
          password: 'StrongPassword123',
        }),
      }),
    );
    expect(loginRes.status).toBe(200);
  });

  it('keeps daily planner recommendation-only and breakdown unsaved by default', async () => {
    vi.spyOn(authService, 'verifySessionToken').mockResolvedValue({
      sessionId: 'sess-1',
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'session-user-123',
        email: 'alice@example.com',
        name: 'Alice',
        createdAt: new Date(),
      },
    });
    vi.spyOn(aiProductivityService, 'buildDailyPlannerData').mockResolvedValue({
      timezone: 'Asia/Kolkata',
      today: '2026-12-19',
      generatedAt: '2026-12-19T10:00:00.000Z',
      overdueTasks: [],
      dueTodayTasks: [],
      highPriorityTasks: [],
      otherPendingTasks: [],
      totalPendingCount: 0,
    });
    const plannerRes = await getDailyPlanner(
      new Request('http://localhost:3000/api/ai/daily-planner?includeAi=false', {
        headers: { cookie: 'orbito_session=valid_session_token_value' },
      }),
    );
    expect(plannerRes.status).toBe(200);
    const plannerBody = await plannerRes.json();
    expect(plannerBody.mode).toBe('recommendation-only');
    expect(plannerBody.recommendation).toBeNull();

    vi.spyOn(aiProductivityService, 'getTaskForBreakdown').mockResolvedValue({
      task: {
        id: VALID_UUID,
        userId: 'session-user-123',
        title: 'Launch site',
        description: null,
        completed: false,
        completedAt: null,
        parentTaskId: null,
        sortOrder: 0,
        dueDate: null,
        priority: 'HIGH',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      existingSubtasks: [],
    });
    vi.spyOn(agentRunner, 'generateTaskBreakdownSuggestions').mockResolvedValue({
      suggestions: [{ title: 'Configure domain', priority: 'MEDIUM' }],
      rationale: 'First step',
    });
    const saveSpy = vi.spyOn(aiProductivityService, 'saveBreakdownSubtasks');

    const bdRes = await breakdownRoute(
      new Request(`http://localhost:3000/api/tasks/${VALID_UUID}/breakdown`, {
        method: 'POST',
        headers: { cookie: 'orbito_session=valid_session_token_value' },
        body: JSON.stringify({ maxSubtasks: 3 }),
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(bdRes.status).toBe(200);
    const bdBody = await bdRes.json();
    expect(bdBody.saved).toBe(false);
    expect(bdBody.suggestions).toHaveLength(1);
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('checks model availability before creating a conversation or persisting a user message in POST /api/chat', async () => {
    vi.spyOn(authService, 'verifySessionToken').mockResolvedValue({
      sessionId: 'sess-1',
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'session-user-123',
        email: 'alice@example.com',
        name: 'Alice',
        createdAt: new Date(),
      },
    });
    vi.spyOn(agentModel, 'resolveModelConfig').mockImplementation(() => {
      throw new ModelUnavailableError('AI model is not configured.');
    });
    const createConvSpy = vi.spyOn(conversationService, 'create');
    const appendMsgSpy = vi.spyOn(conversationService, 'appendMessage');

    const res = await chatRoute(
      new Request('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          cookie: 'orbito_session=valid_session_token_value',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ message: 'Create a task' }),
      }),
    );

    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('MODEL_UNAVAILABLE');
    expect(createConvSpy).not.toHaveBeenCalled();
    expect(appendMsgSpy).not.toHaveBeenCalled();
  });

  it('returns confirmationStatuses from GET /api/conversations/[id] for reload hydration', async () => {
    vi.spyOn(authService, 'verifySessionToken').mockResolvedValue({
      sessionId: 'sess-1',
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'session-user-123',
        email: 'alice@example.com',
        name: 'Alice',
        createdAt: new Date(),
      },
    });
    vi.spyOn(conversationService, 'getWithMessages').mockResolvedValue({
      conversation: {
        id: VALID_UUID,
        userId: 'session-user-123',
        title: 'Cleanup chat',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      messages: [],
    });
    vi.spyOn(confirmationService, 'getStatusesByConversation').mockResolvedValue({
      'conf-1': 'CONFIRMED',
    });

    const res = await getConversationById(
      new Request(`http://localhost:3000/api/conversations/${VALID_UUID}`, {
        headers: { cookie: 'orbito_session=valid_session_token_value' },
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.confirmationStatuses).toEqual({ 'conf-1': 'CONFIRMED' });
  });
});
