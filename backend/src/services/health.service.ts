import { pingDatabase, type DatabaseHealthResult } from '@/repositories/health.repository';

export interface HealthReport {
  status: 'ok' | 'degraded';
  app: 'orbito';
  timestamp: string;
  database: {
    status: 'up' | 'down';
    latencyMs?: number;
  };
}

export async function getHealthStatus(
  checker: () => Promise<DatabaseHealthResult> = () => pingDatabase(),
): Promise<HealthReport> {
  const timestamp = new Date().toISOString();
  let result: DatabaseHealthResult | null = null;

  try {
    result = await checker();
  } catch {
    result = null;
  }

  const healthy = result?.ok === true;
  return {
    status: healthy ? 'ok' : 'degraded',
    app: 'orbito',
    timestamp,
    database: {
      status: healthy ? 'up' : 'down',
      ...(result !== null ? { latencyMs: result.latencyMs } : {}),
    },
  };
}
