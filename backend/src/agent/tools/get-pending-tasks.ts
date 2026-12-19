import { tool } from 'ai';
import { z } from 'zod';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';

const getPendingTasksInputSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export function buildGetPendingTasksTool(ctx: AgentContext) {
  return tool({
    description: 'List pending (incomplete) tasks for the current user.',
    inputSchema: getPendingTasksInputSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'getPendingTasks', input, async () => {
        try {
          const parsed = getPendingTasksInputSchema.parse(input);
          const tasks = await ctx.taskService.getPending(ctx.userId, parsed.limit ?? 50);
          return ok(tasks);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
