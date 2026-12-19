import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { subtaskService } from '@/services/subtask.service';
import { uuidSchema } from '@/validation/common.schema';
import { updateSubtaskSchema } from '@/validation/subtask.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const subtaskId = uuidSchema.parse(id);
  const subtask = await subtaskService.getById(userId, subtaskId);
  return NextResponse.json({ subtask }, { status: 200 });
});

export const PATCH = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const subtaskId = uuidSchema.parse(id);
  const input = updateSubtaskSchema.parse(await parseJsonBody(request));
  const subtask = await subtaskService.update(userId, subtaskId, input);
  return NextResponse.json({ subtask }, { status: 200 });
});

export const DELETE = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const subtaskId = uuidSchema.parse(id);
  await subtaskService.delete(userId, subtaskId);
  return new NextResponse(null, { status: 204 });
});
