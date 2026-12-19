import { tool } from 'ai';
import { z } from 'zod';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';
import { uuidSchema } from '@/validation/common.schema';

const getTaskByIdInputSchema = z.object({
  id: uuidSchema,
});

export function buildGetTaskByIdTool(ctx: AgentContext) {
  return tool({
    description: 'Fetch a single task by its UUID for the current user.',
    inputSchema: getTaskByIdInputSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'getTaskById', input, async () => {
        try {
          const parsed = getTaskByIdInputSchema.parse(input);
          const task = await ctx.taskService.getById(ctx.userId, parsed.id);
          return ok(task);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
