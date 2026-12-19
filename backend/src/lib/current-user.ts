import { NextResponse } from 'next/server';
import { UnauthorizedError } from '@/lib/errors';
import type { PublicUser } from '@/repositories/auth.repository';
import { authService, type AuthService } from '@/services/auth.service';

export const SESSION_COOKIE_NAME = 'orbito_session';

export function extractSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    if (name === SESSION_COOKIE_NAME) {
      const value = part.slice(eqIndex + 1).trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

/**
 * Resolves and verifies the authenticated user from the server-side session cookie.
 * Never reads userId from request bodies, query strings, headers, or model output (FR-AUTH-003).
 */
export async function requireAuthenticatedUser(
  request: Request,
  service: AuthService = authService,
): Promise<PublicUser> {
  const token = extractSessionToken(request);
  const session = await service.verifySessionToken(token);
  if (!session) {
    throw new UnauthorizedError('Authentication required.');
  }
  return session.user;
}

export async function getCurrentUserId(
  request: Request,
  service: AuthService = authService,
): Promise<string> {
  const user = await requireAuthenticatedUser(request, service);
  return user.id;
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date,
): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
