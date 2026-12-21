import { describe, expect, it } from 'vitest';
import {
  extractPendingConfirmation,
  hydrateStoredMessage,
  isMutatingToolSuccess,
  parseSseChunkLine,
} from '@/lib/chat-stream';

describe('chat stream helpers', () => {
  it('parses AI SDK v7 UI stream SSE lines', () => {
    expect(parseSseChunkLine('data: {"type":"text-delta","id":"t1","delta":"Hello"}')).toEqual({
      type: 'text-delta',
      delta: 'Hello',
    });
    expect(
      parseSseChunkLine(
        'data: {"type":"tool-input-available","toolCallId":"c1","toolName":"createTask","input":{"title":"Demo"}}',
      ),
    ).toEqual({
      type: 'tool-input-available',
      toolCallId: 'c1',
      toolName: 'createTask',
      input: { title: 'Demo' },
    });
    expect(
      parseSseChunkLine(
        'data: {"type":"tool-output-available","toolCallId":"c1","output":{"ok":true}}',
      ),
    ).toEqual({
      type: 'tool-output-available',
      toolCallId: 'c1',
      output: { ok: true },
    });
    expect(parseSseChunkLine('data: [DONE]')).toBe('DONE');
    expect(parseSseChunkLine(': comment')).toBeNull();
    expect(parseSseChunkLine('data: {not-json')).toBeNull();
  });

  it('extracts pending delete confirmation envelopes safely', () => {
    expect(
      extractPendingConfirmation({
        ok: true,
        data: {
          status: 'confirmation_required',
          confirmationId: 'abc-123',
          summary: 'Delete task "Roadmap"',
        },
      }),
    ).toEqual({
      confirmationId: 'abc-123',
      summary: 'Delete task "Roadmap"',
    });

    expect(extractPendingConfirmation({ ok: false, error: { code: 'NOT_FOUND' } })).toBeNull();
    expect(extractPendingConfirmation(null)).toBeNull();
  });

  it('detects mutating tool successes for task refresh', () => {
    expect(isMutatingToolSuccess('createTask', { ok: true })).toBe(true);
    expect(isMutatingToolSuccess('completeTask', { ok: true })).toBe(true);
    expect(isMutatingToolSuccess('createTask', { ok: false })).toBe(false);
    expect(isMutatingToolSuccess('getAllTasks', { ok: true })).toBe(false);
  });

  it('hydrates stored assistant message parts with tool traces', () => {
    const msg = hydrateStoredMessage({
      id: 'm1',
      role: 'assistant',
      createdAt: '2026-12-19T10:00:00.000Z',
      parts: [
        { type: 'text', text: 'Done!' },
        {
          type: 'tool-trace',
          toolName: 'createTask',
          args: { title: 'Test' },
          result: { ok: true },
          status: 'success',
        },
      ],
    });
    expect(msg.text).toBe('Done!');
    expect(msg.tools).toHaveLength(1);
    expect(msg.tools[0]?.toolName).toBe('createTask');
    expect(msg.tools[0]?.status).toBe('success');
  });

  it('hydrates persisted confirmation statuses onto deleteTask tool traces', () => {
    const msg = hydrateStoredMessage(
      {
        id: 'm2',
        role: 'assistant',
        createdAt: '2026-12-21T10:00:00.000Z',
        parts: [
          { type: 'text', text: 'Please confirm deletion.' },
          {
            type: 'tool-trace',
            toolName: 'deleteTask',
            args: { id: 't1' },
            result: {
              ok: true,
              data: {
                status: 'confirmation_required',
                confirmationId: 'conf-1',
                summary: 'Delete task "Demo"',
              },
            },
            status: 'success',
          },
        ],
      },
      { 'conf-1': 'CONFIRMED' },
    );

    expect(msg.tools[0]?.confirmationStatus).toBe('CONFIRMED');
  });
});
