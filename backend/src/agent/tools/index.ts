import type { AgentContext } from '@/agent/context';
import { buildCompleteTaskTool } from '@/agent/tools/complete-task';
import { buildCreateTaskTool } from '@/agent/tools/create-task';
import { buildDeleteTaskTool } from '@/agent/tools/delete-task';
import { buildGetAllTasksTool } from '@/agent/tools/get-all-tasks';
import { buildGetPendingTasksTool } from '@/agent/tools/get-pending-tasks';
import { buildGetTaskByIdTool } from '@/agent/tools/get-task-by-id';
import { buildUpdateTaskTool } from '@/agent/tools/update-task';

/**
 * Builds EXACTLY the 7 core task tools documented in SRS §4.4 (FR-AGENT-002).
 * `userId` is bound in closure via `ctx` and NEVER exposed in any tool schema.
 */
export function buildTaskTools(ctx: AgentContext) {
  return {
    createTask: buildCreateTaskTool(ctx),
    getAllTasks: buildGetAllTasksTool(ctx),
    getTaskById: buildGetTaskByIdTool(ctx),
    updateTask: buildUpdateTaskTool(ctx),
    deleteTask: buildDeleteTaskTool(ctx),
    completeTask: buildCompleteTaskTool(ctx),
    getPendingTasks: buildGetPendingTasksTool(ctx),
  };
}

export const CORE_TOOL_NAMES = [
  'createTask',
  'getAllTasks',
  'getTaskById',
  'updateTask',
  'deleteTask',
  'completeTask',
  'getPendingTasks',
] as const;
