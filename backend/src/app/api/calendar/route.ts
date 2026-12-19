import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseSearchParams } from '@/lib/http';
import { calendarService } from '@/services/calendar.service';
import { calendarQuerySchema } from '@/validation/calendar.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const query = calendarQuerySchema.parse(parseSearchParams(request));
  const calendar = await calendarService.getTasksInRange(userId, query);
  return NextResponse.json(calendar, { status: 200 });
});
