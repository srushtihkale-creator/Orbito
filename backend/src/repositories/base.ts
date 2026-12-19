import type { Database } from '@/db/client';

/**
 * Shared repository contract (ARCHITECTURE.md §3).
 * - Repositories are the only layer allowed to import from `@/db`.
 * - Every query must explicitly filter by the server-provided `userId`.
 * - Accept a `Database` instance (or transaction client) so tests can inject `orbito_test`.
 */
export type DbExecutor = Database | Parameters<Parameters<Database['transaction']>[0]>[0];
