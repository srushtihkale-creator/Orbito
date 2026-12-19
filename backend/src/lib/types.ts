export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type MessageRole = 'user' | 'assistant';
export type PendingActionStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
export type FocusSessionType = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';
export type FocusSessionStatus = 'RUNNING' | 'COMPLETED' | 'CANCELLED';

export interface TaskRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  completed: boolean;
  completedAt: Date | null;
  parentTaskId: string | null;
  sortOrder: number;
  dueDate: Date | null;
  priority: TaskPriority;
  createdAt: Date;
  updatedAt: Date;
}

export interface FocusSessionRecord {
  id: string;
  userId: string;
  taskId: string | null;
  sessionType: FocusSessionType;
  status: FocusSessionStatus;
  durationSeconds: number;
  startedAt: Date;
  endedAt: Date | null;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  role: MessageRole;
  parts: unknown;
  createdAt: Date;
}

export interface PendingActionRecord {
  id: string;
  userId: string;
  conversationId: string | null;
  actionType: string;
  payload: unknown;
  status: PendingActionStatus;
  createdAt: Date;
  expiresAt: Date;
  resolvedAt: Date | null;
}

export interface ToolCallLogRecord {
  id: string;
  userId: string;
  conversationId: string | null;
  messageId: string | null;
  stepIndex: number;
  toolName: string;
  arguments: unknown;
  result: unknown;
  status: string;
  durationMs: number;
  createdAt: Date;
}
