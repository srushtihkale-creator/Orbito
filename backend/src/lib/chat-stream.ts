import type { PendingActionStatus } from '@/lib/types';

export interface ChatToolEvent {
  toolCallId: string;
  toolName: string;
  args: unknown;
  result?: unknown;
  status: 'running' | 'success' | 'error';
  errorText?: string;
  confirmationStatus?: PendingActionStatus;
}

export interface ChatUiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  tools: ChatToolEvent[];
  createdAt?: string;
  error?: string;
}

export interface ParsedConfirmation {
  confirmationId: string;
  summary: string;
}

export function extractPendingConfirmation(result: unknown): ParsedConfirmation | null {
  if (typeof result !== 'object' || result === null) return null;
  const envelope = result as {
    ok?: unknown;
    data?: {
      status?: unknown;
      confirmationId?: unknown;
      summary?: unknown;
    };
  };
  if (
    envelope.ok === true &&
    envelope.data?.status === 'confirmation_required' &&
    typeof envelope.data.confirmationId === 'string'
  ) {
    return {
      confirmationId: envelope.data.confirmationId,
      summary:
        typeof envelope.data.summary === 'string'
          ? envelope.data.summary
          : 'Confirm this destructive action to proceed.',
    };
  }
  return null;
}

export function isMutatingToolSuccess(toolName: string, result: unknown): boolean {
  const mutating = new Set(['createTask', 'updateTask', 'completeTask', 'deleteTask']);
  if (!mutating.has(toolName)) return false;
  if (typeof result !== 'object' || result === null) return false;
  return (result as { ok?: unknown }).ok === true;
}

export type StreamChunk =
  | { type: 'text-delta'; delta: string }
  | { type: 'tool-input-available'; toolCallId: string; toolName: string; input: unknown }
  | { type: 'tool-output-available'; toolCallId: string; output: unknown }
  | { type: 'tool-output-error'; toolCallId: string; errorText: string }
  | { type: 'error'; errorText: string };

export function parseSseChunkLine(line: string): StreamChunk | 'DONE' | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) return null;
  const payload = trimmed.slice(5).trim();
  if (!payload) return null;
  if (payload === '[DONE]') return 'DONE';

  try {
    const parsed = JSON.parse(payload) as Record<string, unknown>;
    const type = parsed.type;

    if (type === 'text-delta' && typeof parsed.delta === 'string') {
      return { type: 'text-delta', delta: parsed.delta };
    }
    if (
      type === 'tool-input-available' &&
      typeof parsed.toolCallId === 'string' &&
      typeof parsed.toolName === 'string'
    ) {
      return {
        type: 'tool-input-available',
        toolCallId: parsed.toolCallId,
        toolName: parsed.toolName,
        input: parsed.input,
      };
    }
    if (type === 'tool-output-available' && typeof parsed.toolCallId === 'string') {
      return {
        type: 'tool-output-available',
        toolCallId: parsed.toolCallId,
        output: parsed.output,
      };
    }
    if (
      type === 'tool-output-error' &&
      typeof parsed.toolCallId === 'string' &&
      typeof parsed.errorText === 'string'
    ) {
      return {
        type: 'tool-output-error',
        toolCallId: parsed.toolCallId,
        errorText: parsed.errorText,
      };
    }
    if (type === 'error' && typeof parsed.errorText === 'string') {
      return { type: 'error', errorText: parsed.errorText };
    }
  } catch {
    return null;
  }

  return null;
}

export function hydrateStoredMessage(
  raw: {
    id: string;
    role: 'user' | 'assistant';
    parts: unknown;
    createdAt: string;
  },
  confirmationStatuses?: Record<string, PendingActionStatus>,
): ChatUiMessage {
  const parts = Array.isArray(raw.parts) ? raw.parts : [];
  const textParts: string[] = [];
  const tools: ChatToolEvent[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (typeof part !== 'object' || part === null) continue;
    const record = part as Record<string, unknown>;
    if (record.type === 'text' && typeof record.text === 'string') {
      textParts.push(record.text);
    } else if (record.type === 'tool-trace' && typeof record.toolName === 'string') {
      const pending = extractPendingConfirmation(record.result);
      const confirmationStatus = pending
        ? confirmationStatuses?.[pending.confirmationId]
        : undefined;
      tools.push({
        toolCallId: `${raw.id}-tool-${i}`,
        toolName: record.toolName,
        args: record.args,
        result: record.result,
        status: record.status === 'error' ? 'error' : 'success',
        confirmationStatus,
      });
    }
  }

  return {
    id: raw.id,
    role: raw.role,
    text: textParts.join('\n').trim(),
    tools,
    createdAt: raw.createdAt,
  };
}
