import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, ValidationError, formatZodIssues } from '@/lib/errors';
import { logger } from '@/lib/logger';

export interface RouteContext {
  requestId: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function attachRequestId(response: Response, requestId: string): Response {
  const headers = new Headers(response.headers);
  headers.set('x-request-id', requestId);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: unknown,
): NextResponse<ApiErrorBody> {
  const body: ApiErrorBody = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
  return NextResponse.json(body, {
    status,
    headers: { 'x-request-id': requestId },
  });
}

export function mapErrorToResponse(error: unknown, requestId: string): NextResponse<ApiErrorBody> {
  if (error instanceof AppError) {
    return errorResponse(error.statusCode, error.code, error.message, requestId, error.details);
  }
  if (error instanceof ZodError) {
    return errorResponse(
      400,
      'VALIDATION_ERROR',
      'Validation failed.',
      requestId,
      formatZodIssues(error),
    );
  }
  logger.error('Unhandled route error', {
    requestId,
    error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
  });
  return errorResponse(500, 'INTERNAL', 'An unexpected error occurred.', requestId);
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError('Request body must be valid JSON.');
  }
}

export function parseSearchParams(request: Request): Record<string, string> {
  const params = new URL(request.url).searchParams;
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

export function handleRoute<Args extends unknown[]>(
  handler: (request: Request, ctx: RouteContext, ...args: Args) => Promise<Response>,
) {
  return async (request: Request, ...args: Args): Promise<Response> => {
    const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();
    const start = Date.now();
    try {
      const response = await handler(request, { requestId }, ...args);
      logger.info('HTTP request completed', {
        requestId,
        method: request.method,
        path: new URL(request.url).pathname,
        status: response.status,
        durationMs: Date.now() - start,
      });
      return attachRequestId(response, requestId);
    } catch (error) {
      const response = mapErrorToResponse(error, requestId);
      logger.warn('HTTP request failed', {
        requestId,
        method: request.method,
        path: new URL(request.url).pathname,
        status: response.status,
        durationMs: Date.now() - start,
      });
      return response;
    }
  };
}
