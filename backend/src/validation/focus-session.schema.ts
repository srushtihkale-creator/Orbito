import { z } from 'zod';
import { isoDateTimeSchema, uuidSchema } from '@/validation/common.schema';

export const focusSessionTypeSchema = z.enum(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK']);
export const focusSessionStatusSchema = z.enum(['RUNNING', 'COMPLETED', 'CANCELLED']);

export const createFocusSessionSchema = z.object({
  taskId: uuidSchema.nullable().optional(),
  sessionType: focusSessionTypeSchema.default('FOCUS'),
  durationSeconds: z.coerce.number().int().min(60).max(14400).default(1500),
});

export const updateFocusSessionSchema = z.object({
  status: z.enum(['COMPLETED', 'CANCELLED']),
  endedAt: isoDateTimeSchema.optional(),
});

export const listFocusSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  status: focusSessionStatusSchema.optional(),
  sessionType: focusSessionTypeSchema.optional(),
});

export type CreateFocusSessionInput = z.infer<typeof createFocusSessionSchema>;
export type UpdateFocusSessionInput = z.infer<typeof updateFocusSessionSchema>;
export type ListFocusSessionsQuery = z.infer<typeof listFocusSessionsQuerySchema>;
