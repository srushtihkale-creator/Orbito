import type {
  FocusSessionStatus,
  FocusSessionType,
  MessageRole,
  PendingActionStatus,
  TaskPriority,
} from '@/lib/types';

export interface ApiErrorDetail {
  path?: string;
  message?: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[] | unknown;
  };
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId: string | null;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskDto {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  completed: boolean;
  completedAt: string | null;
  parentTaskId: string | null;
  sortOrder: number;
  dueDate: string | null;
  priority: TaskPriority;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSessionDto {
  id: string;
  userId: string;
  taskId: string | null;
  sessionType: FocusSessionType;
  status: FocusSessionStatus;
  durationSeconds: number;
  startedAt: string;
  endedAt: string | null;
}

export interface FocusSessionStatsDto {
  completedFocusSessions: number;
  totalFocusSeconds: number;
  cancelledSessions: number;
}

export interface DashboardSummaryDto {
  timezone: string;
  range: { from: string; to: string };
  counts: {
    total: number;
    pending: number;
    completed: number;
    overdue: number;
  };
  completionTrend: Array<{
    date: string;
    completedCount: number;
  }>;
}

export interface CalendarResponseDto {
  timezone: string;
  range: { from: string; to: string };
  tasks: TaskDto[];
  byDate: Record<string, TaskDto[]>;
}

export interface DailyPlannerFactsDto {
  timezone: string;
  today: string;
  generatedAt: string;
  overdueTasks: TaskDto[];
  dueTodayTasks: TaskDto[];
  highPriorityTasks: TaskDto[];
  otherPendingTasks: TaskDto[];
  totalPendingCount: number;
}

export interface DailyPlannerResponseDto {
  facts: DailyPlannerFactsDto;
  recommendation: string | null;
  mode: 'recommendation-only';
}

export interface WeeklyReviewFactsDto {
  timezone: string;
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  completedCount: number;
  completedTasks: TaskDto[];
  pendingCount: number;
  overdueCount: number;
  overdueTasks: TaskDto[];
  pendingTasks: TaskDto[];
}

export interface WeeklyReviewResponseDto {
  facts: WeeklyReviewFactsDto;
  summary: string | null;
}

export interface BreakdownSuggestionDto {
  title: string;
  description?: string;
  priority: TaskPriority;
}

export interface BreakdownResponseDto {
  parentTaskId: string;
  parentTitle: string;
  saved: false;
  suggestions: BreakdownSuggestionDto[];
  rationale?: string;
}

export interface ConversationDto {
  id: string;
  userId: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  role: MessageRole;
  parts: unknown;
  createdAt: string;
}

export interface ToolCallLogDto {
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
  createdAt: string;
}

export interface PendingActionDto {
  id: string;
  userId: string;
  conversationId: string | null;
  actionType: string;
  payload: unknown;
  status: PendingActionStatus;
  createdAt: string;
  expiresAt: string;
  resolvedAt: string | null;
}

export interface ConfirmActionResponseDto {
  action: PendingActionDto;
  deletedTask?: TaskDto;
}

export interface TaskListParams {
  status?: 'all' | 'pending' | 'completed';
  priority?: TaskPriority;
  dueBefore?: string;
  dueAfter?: string;
  q?: string;
  sortBy?: 'createdAt' | 'dueDate' | 'priority';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  includeSubtasks?: boolean;
}

export interface CreateTaskPayload {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority;
  completed?: boolean;
}

export interface CreateSubtaskPayload {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority;
  sortOrder?: number;
}

export interface UpdateSubtaskPayload extends Partial<CreateSubtaskPayload> {
  completed?: boolean;
}

function buildQuery(params: object): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  const requestId = response.headers.get('x-request-id');

  if (!response.ok) {
    let code = 'INTERNAL';
    let message = 'Something went wrong. Please try again.';
    let details: unknown;

    try {
      const data = (await response.json()) as Partial<ApiErrorBody>;
      if (data?.error) {
        code = typeof data.error.code === 'string' ? data.error.code : code;
        message = typeof data.error.message === 'string' ? data.error.message : message;
        details = data.error.details;
      }
    } catch {
      if (response.status === 401) {
        code = 'UNAUTHORIZED';
        message = 'Please sign in to continue.';
      }
    }

    throw new ApiClientError(response.status, code, message, details, requestId);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  auth: {
    me: (signal?: AbortSignal) => apiRequest<{ user: AuthUserDto }>('/api/auth/me', { signal }),
    login: (body: { email: string; password: string }) =>
      apiRequest<{ user: AuthUserDto }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    signup: (body: { name: string; email: string; password: string }) =>
      apiRequest<{ user: AuthUserDto }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () =>
      apiRequest<{ ok: true }>('/api/auth/logout', {
        method: 'POST',
      }),
  },

  tasks: {
    list: (params: TaskListParams = {}, signal?: AbortSignal) =>
      apiRequest<{ tasks: TaskDto[] }>(`/api/tasks${buildQuery(params)}`, { signal }),
    get: (id: string, signal?: AbortSignal) =>
      apiRequest<{ task: TaskDto }>(`/api/tasks/${id}`, { signal }),
    create: (body: CreateTaskPayload) =>
      apiRequest<{ task: TaskDto }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: string, body: UpdateTaskPayload) =>
      apiRequest<{ task: TaskDto }>(`/api/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    complete: (id: string) =>
      apiRequest<{ task: TaskDto }>(`/api/tasks/${id}/complete`, {
        method: 'POST',
      }),
    delete: (id: string) =>
      apiRequest<void>(`/api/tasks/${id}`, {
        method: 'DELETE',
      }),
  },

  subtasks: {
    list: (parentId: string, signal?: AbortSignal) =>
      apiRequest<{ subtasks: TaskDto[] }>(`/api/tasks/${parentId}/subtasks`, { signal }),
    create: (parentId: string, body: CreateSubtaskPayload) =>
      apiRequest<{ subtask: TaskDto }>(`/api/tasks/${parentId}/subtasks`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: string, body: UpdateSubtaskPayload) =>
      apiRequest<{ subtask: TaskDto }>(`/api/subtasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      apiRequest<void>(`/api/subtasks/${id}`, {
        method: 'DELETE',
      }),
  },

  dashboard: {
    get: (params: { days?: number; from?: string; to?: string } = {}, signal?: AbortSignal) =>
      apiRequest<DashboardSummaryDto>(`/api/dashboard${buildQuery(params)}`, { signal }),
  },

  calendar: {
    get: (params: { from: string; to: string }, signal?: AbortSignal) =>
      apiRequest<CalendarResponseDto>(`/api/calendar${buildQuery(params)}`, { signal }),
  },

  focusSessions: {
    list: (
      params: { limit?: number; status?: FocusSessionStatus; sessionType?: FocusSessionType } = {},
      signal?: AbortSignal,
    ) =>
      apiRequest<{ sessions: FocusSessionDto[]; stats: FocusSessionStatsDto }>(
        `/api/focus-sessions${buildQuery(params)}`,
        { signal },
      ),
    start: (body: { taskId?: string | null; sessionType?: FocusSessionType; durationSeconds: number }) =>
      apiRequest<{ session: FocusSessionDto }>('/api/focus-sessions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    finish: (id: string, body: { status: 'COMPLETED' | 'CANCELLED'; endedAt?: string }) =>
      apiRequest<{ session: FocusSessionDto }>(`/api/focus-sessions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
  },

  ai: {
    dailyPlanner: (params: { includeAi?: boolean; maxItems?: number } = {}, signal?: AbortSignal) =>
      apiRequest<DailyPlannerResponseDto>(`/api/ai/daily-planner${buildQuery(params)}`, { signal }),
    weeklyReview: (params: { weekStart?: string; includeAi?: boolean } = {}, signal?: AbortSignal) =>
      apiRequest<WeeklyReviewResponseDto>(`/api/ai/weekly-review${buildQuery(params)}`, { signal }),
    breakdown: (taskId: string, body: { maxSubtasks?: number } = {}) =>
      apiRequest<BreakdownResponseDto>(`/api/tasks/${taskId}/breakdown`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    saveBreakdown: (taskId: string, body: { subtasks: CreateSubtaskPayload[] }) =>
      apiRequest<{ parentTaskId: string; subtasks: TaskDto[] }>(
        `/api/tasks/${taskId}/breakdown/save`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        },
      ),
  },

  conversations: {
    list: (signal?: AbortSignal) =>
      apiRequest<{ conversations: ConversationDto[] }>('/api/conversations', { signal }),
    create: (body: { title?: string } = {}) =>
      apiRequest<{ conversation: ConversationDto }>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    get: (id: string, signal?: AbortSignal) =>
      apiRequest<{
        conversation: ConversationDto;
        messages: MessageDto[];
        confirmationStatuses?: Record<string, PendingActionStatus>;
      }>(`/api/conversations/${id}`, { signal }),
    rename: (id: string, body: { title: string }) =>
      apiRequest<{ conversation: ConversationDto }>(`/api/conversations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      apiRequest<void>(`/api/conversations/${id}`, {
        method: 'DELETE',
      }),
    trace: (id: string, signal?: AbortSignal) =>
      apiRequest<{ trace: ToolCallLogDto[] }>(`/api/conversations/${id}/trace`, { signal }),
  },

  confirmations: {
    confirm: (id: string) =>
      apiRequest<ConfirmActionResponseDto>(`/api/confirmations/${id}/confirm`, {
        method: 'POST',
      }),
    cancel: (id: string) =>
      apiRequest<{ action: PendingActionDto }>(`/api/confirmations/${id}/cancel`, {
        method: 'POST',
      }),
  },
};
