import { NextResponse } from 'next/server';
import { buildTaskBreakdownPrompt } from '@/agent/prompts';
import { generateTaskBreakdownSuggestions } from '@/agent/run-agent';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { aiProductivityService } from '@/services/ai-productivity.service';
import { requestBreakdownSchema } from '@/validation/ai-productivity.schema';
import { uuidSchema } from '@/validation/common.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Proposes subtasks for a parent task without saving them automatically (FR-AIPROD-003).
 */
export const POST = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const parentTaskId = uuidSchema.parse(id);

  let rawBody: unknown = {};
  const text = await request.text();
  if (text.trim().length > 0) {
    rawBody = await parseJsonBody(new Request(request.url, { method: 'POST', body: text }));
  }
  const input = requestBreakdownSchema.parse(rawBody);

  const { task, existingSubtasks } = await aiProductivityService.getTaskForBreakdown(
    userId,
    parentTaskId,
  );
  const prompt = buildTaskBreakdownPrompt(task, existingSubtasks, input.maxSubtasks);
  const breakdown = await generateTaskBreakdownSuggestions(prompt);

  return NextResponse.json(
    {
      parentTaskId: task.id,
      parentTitle: task.title,
      saved: false,
      ...breakdown,
    },
    { status: 200 },
  );
});
