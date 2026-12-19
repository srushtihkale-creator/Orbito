import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute } from '@/lib/http';
import { conversationService } from '@/services/conversation.service';
import { uuidSchema } from '@/validation/common.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Returns actual persisted tool_call_logs for a conversation (FR-TRACE-001..003).
 */
export const GET = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const conversationId = uuidSchema.parse(id);
  const trace = await conversationService.getTrace(userId, conversationId);
  return NextResponse.json({ trace }, { status: 200 });
});
