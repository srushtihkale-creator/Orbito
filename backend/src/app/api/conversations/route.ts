import { NextResponse } from 'next/server';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { conversationService } from '@/services/conversation.service';
import { createConversationSchema } from '@/validation/conversation.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const conversations = await conversationService.list(userId);
  return NextResponse.json({ conversations }, { status: 200 });
});

export const POST = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  let raw: unknown = {};
  const text = await request.text();
  if (text.trim().length > 0) {
    raw = await parseJsonBody(new Request(request.url, { method: 'POST', body: text }));
  }
  const input = createConversationSchema.parse(raw);
  const conversation = await conversationService.create(userId, input);
  return NextResponse.json({ conversation }, { status: 201 });
});
