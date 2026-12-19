import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute } from '@/lib/http';
import { confirmationService } from '@/services/confirmation.service';
import { uuidSchema } from '@/validation/common.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const POST = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const confirmationId = uuidSchema.parse(id);
  const result = await confirmationService.confirm(userId, confirmationId);
  return NextResponse.json(result, { status: 200 });
});
