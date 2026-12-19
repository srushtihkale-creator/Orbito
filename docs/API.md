# Orbito Backend API Reference

All backend source code, Next.js Route Handlers, Drizzle migrations, and tests live under `backend/`.

All endpoints follow one consistent error format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | NOT_FOUND | CONFLICT | RATE_LIMITED | MODEL_UNAVAILABLE | INTERNAL",
    "message": "Human-readable message",
    "details": []
  }
}
```

Every response includes an `x-request-id` header. All protected routes require a valid server-verified HTTP-only `orbito_session` cookie (`FR-AUTH-002`, `FR-AUTH-003`). `userId` is never accepted from request bodies, query strings, headers, or model output.

---

## Health

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | Application and PostgreSQL connectivity status (`200` / `503`) |

## Authentication (`FR-AUTH`)

| Method & Path | Auth | Body / Query | Response |
|---|---|---|---|
| `POST /api/auth/signup` | Public | `{ name, email, password (min 8) }` | `201 { user }`, sets `HttpOnly; SameSite=Lax` session cookie (`409` on duplicate email) |
| `POST /api/auth/login` | Public | `{ email, password }` | `200 { user }`, sets session cookie (`401` on invalid credentials) |
| `POST /api/auth/logout` | Cookie | none | `200 { ok: true }`, revokes session and clears cookie |
| `GET /api/auth/me` | Required | none | `200 { user }` (`401` if unauthenticated) |

## Tasks (`FR-TASK`)

| Method & Path | Auth | Body / Query | Response |
|---|---|---|---|
| `GET /api/tasks` | Required | `?status=all\|pending\|completed&priority=LOW\|MEDIUM\|HIGH&dueBefore=&dueAfter=&q=&sortBy=createdAt\|dueDate\|priority&sortOrder=asc\|desc&limit=100&includeSubtasks=false` | `200 { tasks }` (top-level by default) |
| `POST /api/tasks` | Required | `{ title, description?, dueDate?, priority? }` | `201 { task }` |
| `GET /api/tasks/[id]` | Required | UUID path param | `200 { task }` (`404` if missing/foreign) |
| `PATCH /api/tasks/[id]` | Required | Partial `{ title?, description?, dueDate? (null clears), priority?, completed? }` (min 1 field) | `200 { task }`; sets/clears `completedAt` consistently |
| `DELETE /api/tasks/[id]` | Required | UUID path param | `204 No Content` (cascades subtasks) |
| `POST /api/tasks/[id]/complete` | Required | UUID path param | `200 { task }` (idempotent) |

## Subtasks (`FR-SUBTASK`)

| Method & Path | Auth | Body / Query | Response |
|---|---|---|---|
| `GET /api/tasks/[id]/subtasks` | Required | Parent UUID | `200 { subtasks }` ordered by `sortOrder, createdAt` |
| `POST /api/tasks/[id]/subtasks` | Required | `{ title, description?, dueDate?, priority?, sortOrder? }` | `201 { subtask }` (rejects nested subtasks with `409`) |
| `GET /api/subtasks/[id]` | Required | Subtask UUID | `200 { subtask }` (`404` for top-level tasks/foreign IDs) |
| `PATCH /api/subtasks/[id]` | Required | Partial `{ title?, description?, dueDate?, priority?, completed?, sortOrder? }` | `200 { subtask }` (independent from parent) |
| `DELETE /api/subtasks/[id]` | Required | Subtask UUID | `204 No Content` |

## Productivity Views & Focus Timer (`FR-DASH`, `FR-VIEW`, `FR-FOCUS`)

| Method & Path | Auth | Body / Query | Response |
|---|---|---|---|
| `GET /api/dashboard` | Required | `?days=7&from=YYYY-MM-DD&to=YYYY-MM-DD` | `200 { timezone, range, counts: { total, pending, completed, overdue }, completionTrend }` (bucketed by `completedAt`) |
| `GET /api/calendar` | Required | `?from=YYYY-MM-DD&to=YYYY-MM-DD` (max 366 days) | `200 { timezone, range, tasks, byDate }` (excludes null `dueDate`) |
| `GET /api/focus-sessions` | Required | `?limit=30&status=&sessionType=` | `200 { sessions, stats }` |
| `POST /api/focus-sessions` | Required | `{ taskId?, sessionType?, durationSeconds (60..14400) }` | `201 { session }` |
| `PATCH /api/focus-sessions/[id]` | Required | `{ status: "COMPLETED"\|"CANCELLED", endedAt? }` | `200 { session }` (`409` if already finished) |

## Agent Chat, Conversations, Trace & Confirmations (`FR-AGENT`, `FR-CONV`, `FR-TRACE`, `FR-SAFE`)

| Method & Path | Auth | Body / Query | Response |
|---|---|---|---|
| `POST /api/chat` | Required | `{ message, conversationId? }` | Streaming AI SDK UI message stream with `x-conversation-id` header; persists messages & `tool_call_logs` |
| `GET /api/conversations` | Required | none | `200 { conversations }` (newest activity first) |
| `POST /api/conversations` | Required | `{ title? }` | `201 { conversation }` |
| `GET /api/conversations/[id]` | Required | UUID | `200 { conversation, messages }` |
| `PATCH /api/conversations/[id]` | Required | `{ title }` | `200 { conversation }` |
| `DELETE /api/conversations/[id]` | Required | UUID | `204 No Content` (cascades messages) |
| `GET /api/conversations/[id]/trace` | Required | UUID | `200 { trace }` (`tool_call_logs` rows) |
| `POST /api/confirmations/[id]/confirm` | Required | Confirmation UUID | `200 { action, deletedTask }` (single-use, 10m expiry, `409` on expired/reused) |
| `POST /api/confirmations/[id]/cancel` | Required | Confirmation UUID | `200 { action }` |

## AI Productivity (`FR-AIPROD`)

| Method & Path | Auth | Body / Query | Response |
|---|---|---|---|
| `GET /api/ai/daily-planner` | Required | `?includeAi=true\|false&maxItems=8` | `200 { facts, recommendation, mode: "recommendation-only" }` |
| `GET /api/ai/weekly-review` | Required | `?weekStart=YYYY-MM-DD&includeAi=true\|false` | `200 { facts, summary }` (strict Monday–Sunday range using `completedAt`) |
| `POST /api/tasks/[id]/breakdown` | Required | `{ maxSubtasks?: 2..10 }` | `200 { parentTaskId, parentTitle, saved: false, suggestions, rationale? }` |
| `POST /api/tasks/[id]/breakdown/save` | Required | `{ subtasks: CreateSubtaskInput[] (1..20) }` | `201 { parentTaskId, subtasks }` (saved via `SubtaskService`) |

## Core 7 Agent Tools (`FR-AGENT-002`)

1. `createTask` → `taskService.create`
2. `getAllTasks` → `taskService.list`
3. `getTaskById` → `taskService.getById`
4. `updateTask` → `taskService.update`
5. `deleteTask` → `confirmationService.createDeleteConfirmation` (never deletes directly)
6. `completeTask` → `taskService.complete`
7. `getPendingTasks` → `taskService.getPending`
