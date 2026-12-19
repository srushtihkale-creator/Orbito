import { NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/current-user';
import { handleRoute } from '@/lib/http';

export const GET = handleRoute(async (request) => {
  const user = await requireAuthenticatedUser(request);
  return NextResponse.json({ user }, { status: 200 });
});
