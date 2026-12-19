import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody, parseSearchParams } from '@/lib/http';
import { taskService } from '@/services/task.service';
import { createTaskSchema, listTasksQuerySchema } from '@/validation/task.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const query = listTasksQuerySchema.parse(parseSearchParams(request));
  const tasks = await taskService.list(userId, query);
  return NextResponse.json({ tasks }, { status: 200 });
});

export const POST = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const input = createTaskSchema.parse(await parseJsonBody(request));
  const task = await taskService.create(userId, input);
  return NextResponse.json({ task }, { status: 201 });
});
