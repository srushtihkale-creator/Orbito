import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { subtaskService } from '@/services/subtask.service';
import { uuidSchema } from '@/validation/common.schema';
import { createSubtaskSchema } from '@/validation/subtask.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const parentTaskId = uuidSchema.parse(id);
  const subtasks = await subtaskService.listByParent(userId, parentTaskId);
  return NextResponse.json({ subtasks }, { status: 200 });
});

export const POST = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const parentTaskId = uuidSchema.parse(id);
  const input = createSubtaskSchema.parse(await parseJsonBody(request));
  const subtask = await subtaskService.create(userId, parentTaskId, input);
  return NextResponse.json({ subtask }, { status: 201 });
});
