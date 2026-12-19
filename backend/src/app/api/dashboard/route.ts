import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseSearchParams } from '@/lib/http';
import { dashboardService } from '@/services/dashboard.service';
import { dashboardQuerySchema } from '@/validation/dashboard.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const query = dashboardQuerySchema.parse(parseSearchParams(request));
  const summary = await dashboardService.getSummary(userId, query);
  return NextResponse.json(summary, { status: 200 });
});
