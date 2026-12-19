import { NextResponse } from 'next/server';
import { attachSessionCookie } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { authService } from '@/services/auth.service';
import { loginSchema } from '@/validation/auth.schema';

export const POST = handleRoute(async (request) => {
  const input = loginSchema.parse(await parseJsonBody(request));
  const result = await authService.login(input);
  const response = NextResponse.json({ user: result.user }, { status: 200 });
  return attachSessionCookie(response, result.token, result.expiresAt);
});
