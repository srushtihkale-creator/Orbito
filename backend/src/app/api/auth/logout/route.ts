import { NextResponse } from 'next/server';
import { clearSessionCookie, extractSessionToken } from '@/lib/current-user';
import { handleRoute } from '@/lib/http';
import { authService } from '@/services/auth.service';

export const POST = handleRoute(async (request) => {
  const token = extractSessionToken(request);
  await authService.logout(token);
  const response = NextResponse.json({ ok: true }, { status: 200 });
  return clearSessionCookie(response);
});
