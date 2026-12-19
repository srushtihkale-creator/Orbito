import { z } from 'zod';
import { isoDateTimeSchema, queryBooleanSchema } from '@/validation/common.schema';

export const taskPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export const taskStatusFilterSchema = z.enum(['all', 'pending', 'completed']);
export const taskSortFieldSchema = z.enum(['dueDate', 'priority', 'createdAt']);
export const sortDirectionSchema = z.enum(['asc', 'desc']);

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200, 'Title must be at most 200 characters.'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be at most 2000 characters.')
    .nullable()
    .optional(),
  dueDate: isoDateTimeSchema.nullable().optional(),
  priority: taskPrioritySchema.default('MEDIUM'),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty.').max(200, 'Title must be at most 200 characters.').optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be at most 2000 characters.')
      .nullable()
      .optional(),
    dueDate: isoDateTimeSchema.nullable().optional(),
    priority: taskPrioritySchema.optional(),
    completed: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.dueDate !== undefined ||
      data.priority !== undefined ||
      data.completed !== undefined,
    { message: 'At least one field must be provided to update a task.' },
  );

export const listTasksQuerySchema = z.object({
  status: taskStatusFilterSchema.default('all'),
  priority: taskPrioritySchema.optional(),
  dueBefore: isoDateTimeSchema.optional(),
  dueAfter: isoDateTimeSchema.optional(),
  q: z.string().trim().max(200).optional(),
  sortBy: taskSortFieldSchema.default('createdAt'),
  sortOrder: sortDirectionSchema.default('desc'),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  includeSubtasks: queryBooleanSchema.default(false),
});

export const pendingTasksQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
