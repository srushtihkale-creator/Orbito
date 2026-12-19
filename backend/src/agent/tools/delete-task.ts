import { tool } from 'ai';
import { z } from 'zod';
import { executeWithTrace, type AgentContext } from '@/agent/context';
import { fromError, ok } from '@/agent/result';
import { uuidSchema } from '@/validation/common.schema';

const deleteTaskInputSchema = z.object({
  id: uuidSchema,
});

/**
 * Safety-enforced delete tool (FR-SAFE-001, FR-SAFE-002).
 * NEVER deletes directly; creates a pending confirmation that only the user can confirm.
 */
export function buildDeleteTaskTool(ctx: AgentContext) {
  return tool({
    description:
      'Request deletion of a task by UUID. This does NOT delete the task immediately; it creates a pending confirmation card that the user must confirm or cancel.',
    inputSchema: deleteTaskInputSchema,
    execute: async (input) =>
      executeWithTrace(ctx, 'deleteTask', input, async () => {
        try {
          const parsed = deleteTaskInputSchema.parse(input);
          const confirmation = await ctx.confirmationService.createDeleteConfirmation(
            ctx.userId,
            ctx.conversationId,
            parsed.id,
            ctx.now,
          );
          return ok(confirmation);
        } catch (error) {
          return fromError(error);
        }
      }),
  });
}
