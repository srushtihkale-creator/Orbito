import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { taskService } from '@/services/task.service';
import { uuidSchema } from '@/validation/common.schema';
import { updateTaskSchema } from '@/validation/task.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const taskId = uuidSchema.parse(id);
  const task = await taskService.getById(userId, taskId);
  return NextResponse.json({ task }, { status: 200 });
});

export const PATCH = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const taskId = uuidSchema.parse(id);
  const input = updateTaskSchema.parse(await parseJsonBody(request));
  const task = await taskService.update(userId, taskId, input);
  return NextResponse.json({ task }, { status: 200 });
});

export const DELETE = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const taskId = uuidSchema.parse(id);
  await taskService.delete(userId, taskId);
  return new NextResponse(null, { status: 204 });
});
