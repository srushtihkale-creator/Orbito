import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody, parseSearchParams } from '@/lib/http';
import { focusSessionService } from '@/services/focus-session.service';
import {
  createFocusSessionSchema,
  listFocusSessionsQuerySchema,
} from '@/validation/focus-session.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const query = listFocusSessionsQuerySchema.parse(parseSearchParams(request));
  const data = await focusSessionService.listWithStats(userId, query);
  return NextResponse.json(data, { status: 200 });
});

export const POST = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const input = createFocusSessionSchema.parse(await parseJsonBody(request));
  const session = await focusSessionService.start(userId, input);
  return NextResponse.json({ session }, { status: 201 });
});
