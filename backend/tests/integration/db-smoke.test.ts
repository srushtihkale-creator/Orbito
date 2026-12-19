import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { checkDatabaseHealth, createDb } from '@/db/client';
import { getTestDatabaseUrl } from './setup';

const EXPECTED_TABLES = [
  'users',
  'sessions',
  'tasks',
  'focus_sessions',
  'conversations',
  'messages',
  'pending_actions',
  'tool_call_logs',
];

describe('database foundation smoke test (FR-DB-001, FR-DB-002, FR-DB-004)', () => {
  const { db, pool } = createDb(getTestDatabaseUrl());

  afterAll(async () => {
    await pool.end();
  });

  it('connects to orbito_test and responds to health ping', async () => {
    const result = await checkDatabaseHealth(db);
    expect(result.ok).toBe(true);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('has all Phase 0 migrated tables', async () => {
    const res = await db.execute<{ table_name: string }>(sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `);
    const names = new Set(res.rows.map((row) => row.table_name));
    for (const table of EXPECTED_TABLES) {
      expect(names.has(table)).toBe(true);
    }
  });

  it('has completed_at, parent_task_id and sort_order columns on tasks', async () => {
    const res = await db.execute<{ column_name: string }>(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'tasks'
    `);
    const columns = new Set(res.rows.map((row) => row.column_name));
    expect(columns.has('user_id')).toBe(true);
    expect(columns.has('completed_at')).toBe(true);
    expect(columns.has('parent_task_id')).toBe(true);
    expect(columns.has('sort_order')).toBe(true);
  });
});
