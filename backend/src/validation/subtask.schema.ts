import { z } from 'zod';
import { isoDateTimeSchema } from '@/validation/common.schema';
import { taskPrioritySchema } from '@/validation/task.schema';

export const createSubtaskSchema = z.object({
  title: z.string().trim().min(1, 'Subtask title is required.').max(200, 'Title must be at most 200 characters.'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be at most 2000 characters.')
    .nullable()
    .optional(),
  dueDate: isoDateTimeSchema.nullable().optional(),
  priority: taskPrioritySchema.default('MEDIUM'),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
});

export const updateSubtaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Subtask title cannot be empty.').max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    dueDate: isoDateTimeSchema.nullable().optional(),
    priority: taskPrioritySchema.optional(),
    completed: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.dueDate !== undefined ||
      data.priority !== undefined ||
      data.completed !== undefined ||
      data.sortOrder !== undefined,
    { message: 'At least one field must be provided to update a subtask.' },
  );

export type CreateSubtaskInput = z.infer<typeof createSubtaskSchema>;
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>;
