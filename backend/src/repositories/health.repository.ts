import { checkDatabaseHealth, type Database } from '@/db/client';

export interface DatabaseHealthResult {
  ok: boolean;
  latencyMs: number;
}

export async function pingDatabase(db?: Database): Promise<DatabaseHealthResult> {
  return checkDatabaseHealth(db);
}
