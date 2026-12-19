import type { ToolResult } from '@/agent/result';
import type { ConfirmationService } from '@/services/confirmation.service';
import type { TaskService } from '@/services/task.service';

export interface ToolTraceRecord {
  stepIndex: number;
  toolName: string;
  arguments: unknown;
  result: ToolResult<unknown>;
  status: 'success' | 'error';
  durationMs: number;
}

export interface AgentContext {
  userId: string;
  conversationId: string | null;
  now: Date;
  timezone: string;
  taskService: TaskService;
  confirmationService: ConfirmationService;
  onToolTrace?: (record: ToolTraceRecord) => void;
  getStepIndex?: () => number;
}

export async function executeWithTrace<T>(
  ctx: AgentContext,
  toolName: string,
  args: unknown,
  run: () => Promise<ToolResult<T>>,
): Promise<ToolResult<T>> {
  const start = Date.now();
  const result = await run();
  const durationMs = Date.now() - start;

  ctx.onToolTrace?.({
    stepIndex: ctx.getStepIndex ? ctx.getStepIndex() : 0,
    toolName,
    arguments: args,
    result,
    status: result.ok ? 'success' : 'error',
    durationMs,
  });

  return result;
}
