import { tool } from 'ai';
import { z } from 'zod';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';
import { isoDateTimeSchema, uuidSchema } from '@/validation/common.schema';
import { taskPrioritySchema } from '@/validation/task.schema';

const updateTaskInputSchema = z
  .object({
    id: uuidSchema,
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    dueDate: isoDateTimeSchema.nullable().optional(),
    priority: taskPrioritySchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.dueDate !== undefined ||
      data.priority !== undefined,
    { message: 'At least one field to update must be provided.' },
  );

export function buildUpdateTaskTool(ctx: AgentContext) {
  return tool({
    description:
      'Update fields on an existing task by UUID. Pass dueDate: null to clear the due date. At least one updatable field is required.',
    inputSchema: updateTaskInputSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'updateTask', input, async () => {
        try {
          const parsed = updateTaskInputSchema.parse(input);
          const { id, ...patch } = parsed;
          const updated = await ctx.taskService.update(ctx.userId, id, patch);
          return ok(updated);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
