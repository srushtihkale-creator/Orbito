import { describe, expect, it } from 'vitest';
import { getHealthStatus } from '@/services/health.service';
import { GET } from '@/app/api/health/route';
import * as healthRepo from '@/repositories/health.repository';
import { vi } from 'vitest';

describe('health service and route', () => {
  it('reports ok when database ping succeeds', async () => {
    const report = await getHealthStatus(async () => ({ ok: true, latencyMs: 4 }));
    expect(report.status).toBe('ok');
    expect(report.app).toBe('orbito');
    expect(report.database).toEqual({ status: 'up', latencyMs: 4 });
  });

  it('reports degraded when database ping fails or throws', async () => {
    const failed = await getHealthStatus(async () => ({ ok: false, latencyMs: 2 }));
    expect(failed.status).toBe('degraded');
    expect(failed.database).toEqual({ status: 'down', latencyMs: 2 });

    const thrown = await getHealthStatus(async () => {
      throw new Error('connection refused');
    });
    expect(thrown.status).toBe('degraded');
    expect(thrown.database.status).toBe('down');
  });

  it('returns 200 when healthy and 503 when degraded from GET /api/health', async () => {
    vi.spyOn(healthRepo, 'pingDatabase').mockResolvedValueOnce({ ok: true, latencyMs: 3 });
    const okRes = await GET(new Request('http://localhost:3000/api/health'));
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.status).toBe('ok');
    expect(okBody.requestId).toBeTruthy();

    vi.spyOn(healthRepo, 'pingDatabase').mockResolvedValueOnce({ ok: false, latencyMs: 1 });
    const downRes = await GET(new Request('http://localhost:3000/api/health'));
    expect(downRes.status).toBe(503);
    const downBody = await downRes.json();
    expect(downBody.status).toBe('degraded');
  });
});
