import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const priorityEnum = pgEnum('priority', ['LOW', 'MEDIUM', 'HIGH']);
export const messageRoleEnum = pgEnum('message_role', ['user', 'assistant']);
export const pendingActionStatusEnum = pgEnum('pending_action_status', [
  'PENDING',
  'CONFIRMED',
  'CANCELLED',
  'EXPIRED',
]);
export const focusSessionTypeEnum = pgEnum('focus_session_type', [
  'FOCUS',
  'SHORT_BREAK',
  'LONG_BREAK',
]);
export const focusSessionStatusEnum = pgEnum('focus_session_status', [
  'RUNNING',
  'COMPLETED',
  'CANCELLED',
]);

/**
 * Authenticated user accounts (FR-AUTH).
 * Text primary key keeps compatibility with UUIDs and future external auth providers.
 */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: varchar('email', { length: 320 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Server-side sessions (FR-AUTH-002).
 * Only SHA-256 hashes of opaque session tokens are persisted.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('sessions_user_expires_idx').on(table.userId, table.expiresAt)],
);

/**
 * Tasks table (also represents single-level subtasks via `parent_task_id`).
 * Every query must scope by `user_id` derived from a verified server session.
 */
export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    completed: boolean('completed').notNull().default(false),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    parentTaskId: uuid('parent_task_id'),
    sortOrder: integer('sort_order').notNull().default(0),
    dueDate: timestamp('due_date', { withTimezone: true }),
    priority: priorityEnum('priority').notNull().default('MEDIUM'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'tasks_parent_task_id_fk',
      columns: [table.parentTaskId],
      foreignColumns: [table.id],
    }).onDelete('cascade'),
    check(
      'tasks_no_self_parent',
      sql`${table.parentTaskId} IS NULL OR ${table.parentTaskId} <> ${table.id}`,
    ),
    index('tasks_user_completed_idx').on(table.userId, table.completed),
    index('tasks_user_due_date_idx').on(table.userId, table.dueDate),
    index('tasks_user_parent_sort_idx').on(table.userId, table.parentTaskId, table.sortOrder),
    index('tasks_user_completed_at_idx').on(table.userId, table.completedAt),
  ],
);

/**
 * Persisted Pomodoro focus/break sessions (FR-FOCUS-004).
 */
export const focusSessions = pgTable(
  'focus_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'set null' }),
    sessionType: focusSessionTypeEnum('session_type').notNull().default('FOCUS'),
    status: focusSessionStatusEnum('status').notNull().default('RUNNING'),
    durationSeconds: integer('duration_seconds').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (table) => [
    check('focus_sessions_duration_positive', sql`${table.durationSeconds} > 0`),
    index('focus_sessions_user_started_at_idx').on(table.userId, table.startedAt.desc()),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('conversations_user_updated_at_idx').on(table.userId, table.updatedAt.desc()),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    role: messageRoleEnum('role').notNull(),
    parts: jsonb('parts').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('messages_conversation_created_at_idx').on(table.conversationId, table.createdAt),
  ],
);

export const pendingActions = pgTable(
  'pending_actions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    actionType: text('action_type').notNull(),
    payload: jsonb('payload').notNull(),
    status: pendingActionStatusEnum('status').notNull().default('PENDING'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [index('pending_actions_user_status_idx').on(table.userId, table.status)],
);

export const toolCallLogs = pgTable(
  'tool_call_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    messageId: uuid('message_id').references(() => messages.id, {
      onDelete: 'set null',
    }),
    stepIndex: integer('step_index').notNull(),
    toolName: text('tool_name').notNull(),
    arguments: jsonb('arguments').notNull(),
    result: jsonb('result').notNull(),
    status: text('status').notNull(),
    durationMs: integer('duration_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('tool_call_logs_conversation_created_at_idx').on(table.conversationId, table.createdAt),
    index('tool_call_logs_user_created_at_idx').on(table.userId, table.createdAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export type NewTaskRow = typeof tasks.$inferInsert;
export type FocusSessionRow = typeof focusSessions.$inferSelect;
export type FocusSessionType = (typeof focusSessionTypeEnum.enumValues)[number];
export type FocusSessionStatus = (typeof focusSessionStatusEnum.enumValues)[number];
export type ConversationRow = typeof conversations.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
export type PendingActionRow = typeof pendingActions.$inferSelect;
export type ToolCallLogRow = typeof toolCallLogs.$inferSelect;
export type TaskPriority = (typeof priorityEnum.enumValues)[number];
export type PendingActionStatus = (typeof pendingActionStatusEnum.enumValues)[number];
