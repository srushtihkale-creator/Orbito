import { tool } from 'ai';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';
import { createTaskSchema } from '@/validation/task.schema';

export function buildCreateTaskTool(ctx: AgentContext) {
  return tool({
    description:
      'Create a new task for the current user. Convert relative dates like "tomorrow" to an ISO 8601 string using the current date and timezone from the system prompt.',
    inputSchema: createTaskSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'createTask', input, async () => {
        try {
          const parsed = createTaskSchema.parse(input);
          const task = await ctx.taskService.create(ctx.userId, parsed);
          return ok(task);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
