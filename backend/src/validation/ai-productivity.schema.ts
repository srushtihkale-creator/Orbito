import { z } from 'zod';
import { localDateSchema, queryBooleanSchema } from '@/validation/common.schema';
import { createSubtaskSchema } from '@/validation/subtask.schema';

export const dailyPlannerQuerySchema = z.object({
  includeAi: queryBooleanSchema.default(true),
  maxItems: z.coerce.number().int().min(1).max(20).default(8),
});

export const weeklyReviewQuerySchema = z.object({
  weekStart: localDateSchema.optional(),
  includeAi: queryBooleanSchema.default(true),
});

export const requestBreakdownSchema = z.object({
  maxSubtasks: z.coerce.number().int().min(2).max(10).default(5),
});

export const saveBreakdownSchema = z.object({
  subtasks: z.array(createSubtaskSchema).min(1, 'Provide at least one subtask.').max(20),
});

export const aiBreakdownResponseSchema = z.object({
  suggestions: z.array(
    z.object({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000).optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
    }),
  ),
  rationale: z.string().max(1000).optional(),
});

export type DailyPlannerQuery = z.infer<typeof dailyPlannerQuerySchema>;
export type WeeklyReviewQuery = z.infer<typeof weeklyReviewQuerySchema>;
export type RequestBreakdownInput = z.infer<typeof requestBreakdownSchema>;
export type SaveBreakdownInput = z.infer<typeof saveBreakdownSchema>;
