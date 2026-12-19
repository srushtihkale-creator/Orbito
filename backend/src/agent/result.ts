import { ZodError } from 'zod';
import { AppError } from '@/lib/errors';

export type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export function ok<T>(data: T): ToolResult<T> {
  return { ok: true, data };
}

export function fail(code: string, message: string): ToolResult<never> {
  return { ok: false, error: { code, message } };
}

/**
 * Converts service or validation errors into a safe tool envelope (FR-TOOL-001, FR-TOOL-002).
 * Never exposes stack traces, SQL errors, or secrets to the model or user.
 */
export function fromError(error: unknown): ToolResult<never> {
  if (error instanceof AppError) {
    return fail(error.code, error.message);
  }
  if (error instanceof ZodError) {
    const details = error.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    return fail('VALIDATION_ERROR', details || 'Invalid tool arguments.');
  }
  return fail('INTERNAL', 'The operation failed due to an unexpected server error.');
}
