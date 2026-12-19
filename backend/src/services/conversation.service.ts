import { NotFoundError } from '@/lib/errors';
import type {
  ConversationRecord as ConversationRow,
  MessageRecord as MessageRow,
  ToolCallLogRecord as ToolCallLogRow,
} from '@/lib/types';
import {
  conversationRepository,
  type ConversationRepository,
} from '@/repositories/conversation.repository';
import {
  toolCallLogRepository,
  type ToolCallLogRepository,
} from '@/repositories/tool-call-log.repository';
import type {
  CreateConversationInput,
  UpdateConversationInput,
} from '@/validation/conversation.schema';

function deriveTitleFromMessage(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 60) {
    return cleaned;
  }
  return `${cleaned.slice(0, 57)}...`;
}

export function createConversationService(
  convRepo: ConversationRepository = conversationRepository,
  logRepo: ToolCallLogRepository = toolCallLogRepository,
) {
  async function requireConversation(userId: string, id: string): Promise<ConversationRow> {
    const conversation = await convRepo.findById(userId, id);
    if (!conversation) {
      throw new NotFoundError('Conversation not found.');
    }
    return conversation;
  }

  return {
    async create(userId: string, input: CreateConversationInput = {}): Promise<ConversationRow> {
      return convRepo.create(userId, input.title ?? null);
    },

    async list(userId: string): Promise<ConversationRow[]> {
      return convRepo.list(userId);
    },

    async getWithMessages(
      userId: string,
      id: string,
    ): Promise<{ conversation: ConversationRow; messages: MessageRow[] }> {
      const conversation = await requireConversation(userId, id);
      const messages = await convRepo.listMessages(conversation.id);
      return { conversation, messages };
    },

    async rename(
      userId: string,
      id: string,
      input: UpdateConversationInput,
    ): Promise<ConversationRow> {
      const updated = await convRepo.updateTitle(userId, id, input.title);
      if (!updated) {
        throw new NotFoundError('Conversation not found.');
      }
      return updated;
    },

    async delete(userId: string, id: string): Promise<ConversationRow> {
      const deleted = await convRepo.delete(userId, id);
      if (!deleted) {
        throw new NotFoundError('Conversation not found.');
      }
      return deleted;
    },

    async appendMessage(
      userId: string,
      conversationId: string,
      role: 'user' | 'assistant',
      parts: unknown,
      autoTitleText?: string,
    ): Promise<MessageRow> {
      const conversation = await requireConversation(userId, conversationId);
      const message = await convRepo.addMessage(conversation.id, role, parts);
      await convRepo.touchUpdatedAt(userId, conversation.id);

      if (!conversation.title && role === 'user' && autoTitleText) {
        await convRepo.updateTitle(userId, conversation.id, deriveTitleFromMessage(autoTitleText));
      }

      return message;
    },

    async loadHistory(
      userId: string,
      conversationId: string,
      maxMessages: number,
    ): Promise<MessageRow[]> {
      const conversation = await requireConversation(userId, conversationId);
      return convRepo.listRecentMessages(conversation.id, maxMessages);
    },

    async getTrace(userId: string, conversationId: string): Promise<ToolCallLogRow[]> {
      const conversation = await requireConversation(userId, conversationId);
      return logRepo.listByConversation(userId, conversation.id);
    },

    async recordToolCallLogs(
      userId: string,
      conversationId: string,
      messageId: string | null,
      logs: Array<{
        stepIndex: number;
        toolName: string;
        arguments: unknown;
        result: unknown;
        status: 'success' | 'error';
        durationMs: number;
      }>,
    ): Promise<ToolCallLogRow[]> {
      if (logs.length === 0) {
        return [];
      }
      const conversation = await requireConversation(userId, conversationId);
      return logRepo.insertMany(
        logs.map((log) => ({
          userId,
          conversationId: conversation.id,
          messageId,
          ...log,
        })),
      );
    },
  };
}

export const conversationService = createConversationService();
export type ConversationService = ReturnType<typeof createConversationService>;
