import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { handleRoute } from '@/lib/http';

describe('handleRoute error mapping (FR-TASK-009, FR-SAFE-005)', () => {
  it('attaches x-request-id on success', async () => {
    const route = handleRoute(async () => Response.json({ ok: true }, { status: 200 }));
    const res = await route(new Request('http://localhost:3000/api/health'));

    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('maps AppError subclasses to consistent error envelope', async () => {
    const route = handleRoute(async () => {
      throw new NotFoundError('Task not found.');
    });
    const res = await route(new Request('http://localhost:3000/api/tasks/123'));
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Task not found.',
      },
    });
  });

  it('maps ValidationError with details', async () => {
    const route = handleRoute(async () => {
      throw new ValidationError('Invalid task.', [{ field: 'title', message: 'Required' }]);
    });
    const res = await route(new Request('http://localhost:3000/api/tasks'));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual([{ field: 'title', message: 'Required' }]);
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field details', async () => {
    const schema = z.object({ title: z.string().min(1) });
    const route = handleRoute(async () => {
      schema.parse({ title: '' });
      return Response.json({ ok: true });
    });
    const res = await route(new Request('http://localhost:3000/api/tasks'));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details[0].field).toBe('title');
  });

  it('hides internal error messages and stack traces on unexpected errors', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const route = handleRoute(async () => {
      throw new Error('SELECT * FROM secrets WHERE password=123');
    });
    const res = await route(new Request('http://localhost:3000/api/tasks'));
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: 'INTERNAL',
        message: 'An unexpected error occurred.',
      },
    });
    expect(JSON.stringify(body)).not.toContain('password=123');
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });
});
