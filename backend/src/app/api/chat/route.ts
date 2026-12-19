import type { ModelMessage } from 'ai';
import { runAgentStream } from '@/agent/run-agent';
import { getCurrentUserId } from '@/lib/current-user';
import { ModelUnavailableError } from '@/lib/errors';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { logger } from '@/lib/logger';
import { confirmationService } from '@/services/confirmation.service';
import { conversationService } from '@/services/conversation.service';
import { taskService } from '@/services/task.service';
import { chatRequestSchema } from '@/validation/chat.schema';

export const dynamic = 'force-dynamic';

function extractTextFromStoredParts(parts: unknown): string {
  if (!Array.isArray(parts)) {
    return typeof parts === 'string' ? parts : '';
  }
  return parts
    .filter(
      (part): part is { type: 'text'; text: string } =>
        typeof part === 'object' &&
        part !== null &&
        (part as { type?: unknown }).type === 'text' &&
        typeof (part as { text?: unknown }).text === 'string',
    )
    .map((part) => part.text)
    .join('\n');
}

export const POST = handleRoute(async (request, { requestId }) => {
  const userId = await getCurrentUserId(request);
  const input = chatRequestSchema.parse(await parseJsonBody(request));

  const maxHistory = Number(process.env.MAX_HISTORY_MESSAGES ?? 30);
  const historyLimit = Number.isInteger(maxHistory) && maxHistory > 0 ? maxHistory : 30;
  const timezone = process.env.APP_TIMEZONE || 'Asia/Kolkata';

  let conversationId = input.conversationId;
  if (!conversationId) {
    const created = await conversationService.create(userId);
    conversationId = created.id;
  }

  const historyRows = await conversationService.loadHistory(userId, conversationId, historyLimit);
  await conversationService.appendMessage(
    userId,
    conversationId,
    'user',
    [{ type: 'text', text: input.message }],
    input.message,
  );

  const modelMessages: ModelMessage[] = [
    ...historyRows
      .map((row) => ({
        role: row.role,
        content: extractTextFromStoredParts(row.parts),
      }))
      .filter((msg) => msg.content.length > 0),
    { role: 'user', content: input.message },
  ];

  const activeConversationId = conversationId;

  try {
    const streamResult = runAgentStream({
      ctx: {
        userId,
        conversationId: activeConversationId,
        now: new Date(),
        timezone,
        taskService,
        confirmationService,
      },
      messages: modelMessages,
      abortSignal: request.signal,
      onFinish: async ({ text, traces }) => {
        const assistantParts = [
          { type: 'text', text },
          ...traces.map((trace) => ({
            type: 'tool-trace',
            toolName: trace.toolName,
            args: trace.arguments,
            result: trace.result,
            status: trace.status,
            durationMs: trace.durationMs,
            stepIndex: trace.stepIndex,
          })),
        ];

        const savedMessage = await conversationService.appendMessage(
          userId,
          activeConversationId,
          'assistant',
          assistantParts,
        );

        await conversationService.recordToolCallLogs(
          userId,
          activeConversationId,
          savedMessage.id,
          traces,
        );
      },
    });

    return streamResult.toUIMessageStreamResponse({
      headers: {
        'x-conversation-id': activeConversationId,
        'x-request-id': requestId,
      },
    });
  } catch (error) {
    if (error instanceof ModelUnavailableError) {
      throw error;
    }
    logger.error('Chat stream initialization failed', {
      requestId,
      conversationId: activeConversationId,
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    });
    throw new ModelUnavailableError();
  }
});
