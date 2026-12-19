import { tool } from 'ai';
import { z } from 'zod';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';
import { uuidSchema } from '@/validation/common.schema';

const completeTaskInputSchema = z.object({
  id: uuidSchema,
});

export function buildCompleteTaskTool(ctx: AgentContext) {
  return tool({
    description: 'Mark a task as completed by UUID. This action is idempotent.',
    inputSchema: completeTaskInputSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'completeTask', input, async () => {
        try {
          const parsed = completeTaskInputSchema.parse(input);
          const task = await ctx.taskService.complete(ctx.userId, parsed.id);
          return ok(task);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
