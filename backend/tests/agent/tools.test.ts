import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildTaskTools, CORE_TOOL_NAMES } from '@/agent/tools';
import type { ToolTraceRecord } from '@/agent/context';
import { NotFoundError } from '@/lib/errors';
import type { TaskRecord } from '@/lib/types';
import type { ConfirmationService } from '@/services/confirmation.service';
import type { TaskService } from '@/services/task.service';

const TASK_ID = '11111111-1111-4111-8111-111111111111';

function makeTask(overrides: Partial<TaskRecord> = {}): TaskRecord {
  const now = new Date('2026-12-19T10:00:00.000Z');
  return {
    id: TASK_ID,
    userId: 'user-a',
    title: 'Write tests',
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

function makeContext(overrides: {
  taskService?: Partial<TaskService>;
  confirmationService?: Partial<ConfirmationService>;
  traces?: ToolTraceRecord[];
} = {}) {
  const traces = overrides.traces ?? [];
  const taskService = {
    create: vi.fn().mockResolvedValue(makeTask()),
    list: vi.fn().mockResolvedValue([makeTask()]),
    getById: vi.fn().mockResolvedValue(makeTask()),
    update: vi.fn().mockResolvedValue(makeTask({ title: 'Updated' })),
    delete: vi.fn(),
    complete: vi.fn().mockResolvedValue(makeTask({ completed: true, completedAt: new Date() })),
    getPending: vi.fn().mockResolvedValue([makeTask()]),
    ...overrides.taskService,
  } as TaskService;

  const confirmationService = {
    createDeleteConfirmation: vi.fn().mockResolvedValue({
      status: 'confirmation_required' as const,
      confirmationId: 'conf-1',
      actionType: 'DELETE_TASK' as const,
      summary: 'Delete task "Write tests"',
      expiresAt: new Date('2026-12-19T10:10:00.000Z').toISOString(),
    }),
    confirm: vi.fn(),
    cancel: vi.fn(),
    ...overrides.confirmationService,
  } as ConfirmationService;

  return {
    ctx: {
      userId: 'server-bound-user',
      conversationId: 'conv-1',
      now: new Date('2026-12-19T10:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      taskService,
      confirmationService,
      onToolTrace: (t: ToolTraceRecord) => traces.push(t),
      getStepIndex: () => 0,
    },
    taskService,
    confirmationService,
    traces,
  };
}

describe('Agent core 7 tools (FR-AGENT-002, FR-AGENT-007, FR-TOOL-001..004, FR-SAFE-001/006)', () => {
  it('exposes exactly the 7 documented tools', () => {
    const { ctx } = makeContext();
    const tools = buildTaskTools(ctx);
    expect(Object.keys(tools).sort()).toEqual([...CORE_TOOL_NAMES].sort());
    expect(Object.keys(tools)).toHaveLength(7);
  });

  it('never exposes userId in any tool input schema', () => {
    const { ctx } = makeContext();
    const tools = buildTaskTools(ctx);

    for (const [name, definition] of Object.entries(tools)) {
      const schema = (definition as { inputSchema?: unknown }).inputSchema;
      expect(schema, `${name} should define inputSchema`).toBeDefined();
      const jsonSchema = z.toJSONSchema(schema as z.ZodType);
      const properties = (jsonSchema.properties ?? {}) as Record<string, unknown>;
      expect(properties.userId, `${name} must not expose userId`).toBeUndefined();
      expect(properties.user_id, `${name} must not expose user_id`).toBeUndefined();
    }
  });

  it('returns ok:true envelope and binds server userId + records traces', async () => {
    const { ctx, taskService, traces } = makeContext();
    const tools = buildTaskTools(ctx);

    const createRes = await tools.createTask.execute!(
      { title: 'Plan sprint', priority: 'HIGH' },
      { toolCallId: 'tc-1', messages: [], context: {} },
    );
    expect(createRes).toMatchObject({ ok: true });
    expect(taskService.create).toHaveBeenCalledWith(
      'server-bound-user',
      expect.objectContaining({ title: 'Plan sprint', priority: 'HIGH' }),
    );
    expect(traces[0]).toMatchObject({
      toolName: 'createTask',
      status: 'success',
    });
    expect(traces[0]?.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('deleteTask creates a pending confirmation and never calls taskService.delete directly', async () => {
    const { ctx, taskService, confirmationService } = makeContext();
    const tools = buildTaskTools(ctx);

    const res = await tools.deleteTask.execute!(
      { id: TASK_ID },
      { toolCallId: 'tc-del', messages: [], context: {} },
    );
    expect(res).toMatchObject({
      ok: true,
      data: { status: 'confirmation_required', confirmationId: 'conf-1' },
    });
    expect(confirmationService.createDeleteConfirmation).toHaveBeenCalledWith(
      'server-bound-user',
      'conv-1',
      TASK_ID,
      ctx.now,
    );
    expect(taskService.delete).not.toHaveBeenCalled();
  });

  it('converts service errors and invalid arguments into ok:false envelopes', async () => {
    const { ctx, traces } = makeContext({
      taskService: {
        getById: vi.fn().mockRejectedValue(new NotFoundError('Task not found.')),
      },
    });
    const tools = buildTaskTools(ctx);

    const notFoundRes = await tools.getTaskById.execute!(
      { id: TASK_ID },
      { toolCallId: 'tc-nf', messages: [], context: {} },
    );
    expect(notFoundRes).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'Task not found.' },
    });

    const invalidRes = await tools.updateTask.execute!(
      { id: TASK_ID },
      { toolCallId: 'tc-inv', messages: [], context: {} },
    );
    expect(invalidRes).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION_ERROR' },
    });

    expect(traces.every((t) => t.status === 'error')).toBe(true);
  });
});
