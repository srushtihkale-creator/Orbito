import { tool } from 'ai';
import { z } from 'zod';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';
import { isoDateTimeSchema } from '@/validation/common.schema';
import { taskPrioritySchema, taskStatusFilterSchema } from '@/validation/task.schema';

const getAllTasksInputSchema = z.object({
  status: taskStatusFilterSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueBefore: isoDateTimeSchema.optional(),
  dueAfter: isoDateTimeSchema.optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export function buildGetAllTasksTool(ctx: AgentContext) {
  return tool({
    description:
      'List tasks for the current user with optional filters (status, priority, dueBefore, dueAfter, search, limit). Use search to find a task by name before updating, completing, or deleting it.',
    inputSchema: getAllTasksInputSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'getAllTasks', input, async () => {
        try {
          const parsed = getAllTasksInputSchema.parse(input);
          const tasks = await ctx.taskService.list(ctx.userId, {
            status: parsed.status ?? 'all',
            priority: parsed.priority,
            dueBefore: parsed.dueBefore,
            dueAfter: parsed.dueAfter,
            q: parsed.search,
            limit: parsed.limit ?? 100,
          });
          return ok(tasks);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
