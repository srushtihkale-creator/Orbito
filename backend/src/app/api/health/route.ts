import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/http';
import { getHealthStatus } from '@/services/health.service';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health
 * Returns application and database connectivity status.
 */
export const GET = handleRoute(async (_request, { requestId }) => {
  const report = await getHealthStatus();
  const status = report.status === 'ok' ? 200 : 503;

  return NextResponse.json(
    {
      ...report,
      requestId,
    },
    { status },
  );
});
