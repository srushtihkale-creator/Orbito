import { NextResponse } from 'next/server';
import { attachSessionCookie } from '@/lib/current-user';
import { handleRoute, parseJsonBody } from '@/lib/http';
import { authService } from '@/services/auth.service';
import { signupSchema } from '@/validation/auth.schema';

export const POST = handleRoute(async (request) => {
  const input = signupSchema.parse(await parseJsonBody(request));
  const result = await authService.signup(input);
  const response = NextResponse.json({ user: result.user }, { status: 201 });
  return attachSessionCookie(response, result.token, result.expiresAt);
});
