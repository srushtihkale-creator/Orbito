import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { aiProductivityService } from '@/services/ai-productivity.service';
import { saveBreakdownSchema } from '@/validation/ai-productivity.schema';
import { uuidSchema } from '@/validation/common.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Persists user-reviewed breakdown subtasks through SubtaskService (FR-AIPROD-004).
 */
export const POST = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const parentTaskId = uuidSchema.parse(id);
  const input = saveBreakdownSchema.parse(await parseJsonBody(request));

  const subtasks = await aiProductivityService.saveBreakdownSubtasks(userId, parentTaskId, input);
  return NextResponse.json({ parentTaskId, subtasks }, { status: 201 });
});
