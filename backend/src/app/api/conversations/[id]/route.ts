import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { confirmationService } from '@/services/confirmation.service';
import { conversationService } from '@/services/conversation.service';
import { uuidSchema } from '@/validation/common.schema';
import { updateConversationSchema } from '@/validation/conversation.schema';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const conversationId = uuidSchema.parse(id);
  const data = await conversationService.getWithMessages(userId, conversationId);
  const confirmationStatuses = await confirmationService.getStatusesByConversation(
    userId,
    conversationId,
  );
  return NextResponse.json({ ...data, confirmationStatuses }, { status: 200 });
});

export const PATCH = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const conversationId = uuidSchema.parse(id);
  const input = updateConversationSchema.parse(await parseJsonBody(request));
  const conversation = await conversationService.rename(userId, conversationId, input);
  return NextResponse.json({ conversation }, { status: 200 });
});

export const DELETE = handleRoute(async (request, _ctx, routeParams: RouteParams) => {
  const userId = await getCurrentUserId(request);
  const { id } = await routeParams.params;
  const conversationId = uuidSchema.parse(id);
  await conversationService.delete(userId, conversationId);
  return new NextResponse(null, { status: 204 });
});
