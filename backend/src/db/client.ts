import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '@/db/schema';
import { getEnv } from '@/lib/env';
import { logger } from '@/lib/logger';

export type Database = NodePgDatabase<typeof schema>;

interface DbHandle {
  pool: Pool;
  db: Database;
}

const globalForDb = globalThis as unknown as {
  orbitoDbHandle?: DbHandle;
};

export function createDb(connectionString: string): DbHandle {
  const isServerless = Boolean(process.env.VERCEL);
  const pool = new Pool({
    connectionString,
    max: isServerless ? 2 : 10,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 5_000,
  });
  const db = drizzle(pool, { schema });
  return { pool, db };
}

export function getDb(): Database {
  if (!globalForDb.orbitoDbHandle) {
    globalForDb.orbitoDbHandle = createDb(getEnv().DATABASE_URL);
  }
  return globalForDb.orbitoDbHandle.db;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.orbitoDbHandle) {
    await globalForDb.orbitoDbHandle.pool.end();
    globalForDb.orbitoDbHandle = undefined;
  }
}

export async function checkDatabaseHealth(
  db: Database = getDb(),
): Promise<{ ok: boolean; latencyMs: number }> {
  const start = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    return { ok: true, latencyMs: Date.now() - start };
  } catch (error) {
    logger.error('Database health check failed', {
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    });
    return { ok: false, latencyMs: Date.now() - start };
  }
}
