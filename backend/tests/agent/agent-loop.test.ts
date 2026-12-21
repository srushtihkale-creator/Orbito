import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { resolveModelConfig } from '@/agent/model';
import { buildAgentSystemPrompt } from '@/agent/prompts';
import { runAgentText } from '@/agent/run-agent';
import { ModelUnavailableError } from '@/lib/errors';
import type { TaskRecord } from '@/lib/types';
import type { ConfirmationService } from '@/services/confirmation.service';
import type { TaskService } from '@/services/task.service';

const TASK_A = '11111111-1111-4111-8111-111111111111';
const TASK_B = '22222222-2222-4222-8222-222222222222';

function makeTask(id: string, title: string, completed = false): TaskRecord {
  const now = new Date('2026-12-19T10:00:00.000Z');
  return {
    id,
    userId: 'user-a',
    title,
    description: null,
    completed,
    completedAt: completed ? now : null,
    parentTaskId: null,
    sortOrder: 0,
    dueDate: null,
    priority: 'MEDIUM',
    createdAt: now,
    updatedAt: now,
  };
}

function makeUsage() {
  return {
    inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
    outputTokens: { total: 5, text: 5, reasoning: undefined },
  };
}

function makeCtx() {
  const taskService = {
    create: vi.fn().mockResolvedValue(makeTask(TASK_A, 'Buy groceries')),
    list: vi.fn().mockResolvedValue([makeTask(TASK_A, 'Buy groceries')]),
    getById: vi.fn().mockResolvedValue(makeTask(TASK_A, 'Buy groceries')),
    update: vi.fn().mockResolvedValue(makeTask(TASK_A, 'Buy groceries')),
    delete: vi.fn(),
    complete: vi.fn().mockImplementation(async (_u: string, id: string) =>
      makeTask(id, 'Task', true),
    ),
    getPending: vi.fn().mockResolvedValue([]),
  } as TaskService;

  const confirmationService = {
    createDeleteConfirmation: vi.fn().mockResolvedValue({
      status: 'confirmation_required' as const,
      confirmationId: 'conf-1',
      actionType: 'DELETE_TASK' as const,
      summary: 'Delete task "Buy groceries"',
      expiresAt: '2026-12-19T10:10:00.000Z',
    }),
    confirm: vi.fn(),
    cancel: vi.fn(),
    getStatusesByConversation: vi.fn().mockResolvedValue({}),
  } as ConfirmationService;

  return {
    ctx: {
      userId: 'user-a',
      conversationId: 'conv-1',
      now: new Date('2026-12-19T10:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      taskService,
      confirmationService,
    },
    taskService,
    confirmationService,
  };
}

describe('Agent prompt and provider configuration (FR-AGENT-006, FR-AGENT-008, FR-SAFE-004)', () => {
  it('includes current date, time, timezone offset and clean-reply rules in system prompt', () => {
    const prompt = buildAgentSystemPrompt(new Date('2026-12-19T20:00:00.000Z'), 'Asia/Kolkata');
    expect(prompt).toContain('2026-12-20'); // IST date
    expect(prompt).toContain('2026-12-21'); // tomorrow IST date
    expect(prompt).toContain('Asia/Kolkata');
    expect(prompt).toContain('+05:30');
    expect(prompt).toContain('2026-12-21T09:00:00+05:30');
    expect(prompt).toContain('UNTRUSTED DATA');
    expect(prompt).toContain('ok');
    expect(prompt).toContain('Hinglish');
    expect(prompt).toContain('NEVER display code blocks, raw JSON');

    const englishPrompt = buildAgentSystemPrompt(
      new Date('2026-12-19T20:00:00.000Z'),
      'Asia/Kolkata',
      'en-IN',
    );
    expect(englishPrompt).toContain('selected English');
    expect(englishPrompt).toContain('strictly in clear English');

    const hindiPrompt = buildAgentSystemPrompt(
      new Date('2026-12-19T20:00:00.000Z'),
      'Asia/Kolkata',
      'hi-IN',
    );
    expect(hindiPrompt).toContain('selected Hindi');
    expect(hindiPrompt).toContain('Devanagari');
  });

  it('resolves Google Gemini configuration strictly from env without leaking keys', () => {
    const geminiCfg = resolveModelConfig({
      NODE_ENV: 'test',
      AI_PROVIDER: 'google',
      AI_MODEL: 'test-gemini-model',
      GEMINI_API_KEY: 'key-a',
    });
    expect(geminiCfg.provider).toBe('google');
    expect(geminiCfg.modelId).toBe('test-gemini-model');
    expect(geminiCfg.apiKey).toBe('key-a');

    const altKeyCfg = resolveModelConfig({
      NODE_ENV: 'test',
      AI_PROVIDER: 'google',
      AI_MODEL: 'test-gemini-model-b',
      GOOGLE_GENERATIVE_AI_API_KEY: 'key-b',
    });
    expect(altKeyCfg.provider).toBe('google');
    expect(altKeyCfg.modelId).toBe('test-gemini-model-b');
    expect(altKeyCfg.apiKey).toBe('key-b');

    expect(() =>
      resolveModelConfig({
        NODE_ENV: 'test',
        AI_PROVIDER: 'google',
        AI_MODEL: 'test-gemini-model',
      }),
    ).toThrow(ModelUnavailableError);

    expect(() =>
      resolveModelConfig({
        NODE_ENV: 'test',
        AI_PROVIDER: 'openai',
        AI_MODEL: 'test-model',
        GEMINI_API_KEY: 'key-a',
      }),
    ).toThrow(ModelUnavailableError);
  });
});

describe('Agent loop deterministic tests (FR-AGENT-003..005, FR-AGENT-011)', () => {
  it('executes 2 sequential tool calls and returns final text', async () => {
    const { ctx, taskService } = makeCtx();
    let call = 0;

    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        call += 1;
        if (call === 1) {
          return {
            content: [
              {
                type: 'tool-call',
                toolCallId: 'c1',
                toolName: 'createTask',
                input: JSON.stringify({ title: 'Buy groceries', priority: 'HIGH' }),
              },
            ],
            finishReason: { unified: 'tool-calls', raw: 'tool_use' },
            usage: makeUsage(),
            warnings: [],
          };
        }
        if (call === 2) {
          return {
            content: [
              {
                type: 'tool-call',
                toolCallId: 'c2',
                toolName: 'getAllTasks',
                input: JSON.stringify({ status: 'pending' }),
              },
            ],
            finishReason: { unified: 'tool-calls', raw: 'tool_use' },
            usage: makeUsage(),
            warnings: [],
          };
        }
        return {
          content: [{ type: 'text', text: 'Created Buy groceries and listed your pending tasks.' }],
          finishReason: { unified: 'stop', raw: 'end_turn' },
          usage: makeUsage(),
          warnings: [],
        };
      },
    });

    const result = await runAgentText({
      ctx,
      model,
      messages: [{ role: 'user', content: 'Add Buy groceries and show pending tasks' }],
    });

    expect(taskService.create).toHaveBeenCalledTimes(1);
    expect(taskService.list).toHaveBeenCalledTimes(1);
    expect(result.traces.map((t) => t.toolName)).toEqual(['createTask', 'getAllTasks']);
    expect(result.stepCount).toBe(3);
    expect(result.hitStepLimit).toBe(false);
    expect(result.text).toContain('Buy groceries');
  });

  it('executes parallel tool calls in a single step', async () => {
    const { ctx, taskService } = makeCtx();
    let call = 0;

    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        call += 1;
        if (call === 1) {
          return {
            content: [
              {
                type: 'tool-call',
                toolCallId: 'p1',
                toolName: 'completeTask',
                input: JSON.stringify({ id: TASK_A }),
              },
              {
                type: 'tool-call',
                toolCallId: 'p2',
                toolName: 'completeTask',
                input: JSON.stringify({ id: TASK_B }),
              },
            ],
            finishReason: { unified: 'tool-calls', raw: 'tool_use' },
            usage: makeUsage(),
            warnings: [],
          };
        }
        return {
          content: [{ type: 'text', text: 'Marked both tasks completed.' }],
          finishReason: { unified: 'stop', raw: 'end_turn' },
          usage: makeUsage(),
          warnings: [],
        };
      },
    });

    const result = await runAgentText({
      ctx,
      model,
      messages: [{ role: 'user', content: 'Complete tasks A and B' }],
    });

    expect(taskService.complete).toHaveBeenCalledTimes(2);
    expect(result.traces).toHaveLength(2);
    expect(result.text).toContain('both tasks');
  });

  it('stops cleanly at maxSteps when model never stops calling tools', async () => {
    const { ctx } = makeCtx();
    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [
          {
            type: 'tool-call',
            toolCallId: `loop-${Math.random()}`,
            toolName: 'getPendingTasks',
            input: JSON.stringify({ limit: 5 }),
          },
        ],
        finishReason: { unified: 'tool-calls', raw: 'tool_use' },
        usage: makeUsage(),
        warnings: [],
      }),
    });

    const result = await runAgentText({
      ctx,
      model,
      maxSteps: 2,
      messages: [{ role: 'user', content: 'Keep checking forever' }],
    });

    expect(result.stepCount).toBe(2);
    expect(result.hitStepLimit).toBe(true);
    expect(result.text).toContain('maximum limit of 2 steps');
  });

  it('wraps provider failures in generic ModelUnavailableError without leaking raw body', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx } = makeCtx();
    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        throw new Error('401 Invalid API key sk-live-secret-999');
      },
    });

    await expect(
      runAgentText({
        ctx,
        model,
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    ).rejects.toThrow(ModelUnavailableError);

    try {
      await runAgentText({
        ctx,
        model,
        messages: [{ role: 'user', content: 'Hello' }],
      });
    } catch (err) {
      expect(String(err)).not.toContain('sk-live-secret-999');
    }
    expect(errorSpy).toHaveBeenCalled();
  });
});
