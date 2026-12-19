import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { focusSessionService } from '@/services/focus-session.service';
import { uuidSchema } from '@/validation/common.schema';
import { updateFocusSessionSchema } from '@/validation/focus-session.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const PATCH = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const sessionId = uuidSchema.parse(id);
  const input = updateFocusSessionSchema.parse(await parseJsonBody(request));
  const session = await focusSessionService.finish(userId, sessionId, input);
  return NextResponse.json({ session }, { status: 200 });
});
