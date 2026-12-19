import crypto from 'node:crypto';
import { ConflictError, UnauthorizedError } from '@/lib/errors';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '@/lib/password';
import {
  authRepository,
  type AuthRepository,
  type PublicUser,
  type ValidSessionRecord,
} from '@/repositories/auth.repository';
import type { LoginInput, SignupInput } from '@/validation/auth.schema';

export interface AuthResult {
  user: PublicUser;
  token: string;
  expiresAt: Date;
}

function getSessionTtlMs(): number {
  const daysRaw = Number(process.env.SESSION_TTL_DAYS ?? 7);
  const days = Number.isInteger(daysRaw) && daysRaw >= 1 && daysRaw <= 30 ? daysRaw : 7;
  return days * 24 * 60 * 60 * 1000;
}

export function createAuthService(repo: AuthRepository = authRepository) {
  async function issueSession(userId: string, now: Date): Promise<{ token: string; expiresAt: Date }> {
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(now.getTime() + getSessionTtlMs());
    await repo.createSession({ userId, tokenHash, expiresAt });
    return { token, expiresAt };
  }

  return {
    async signup(input: SignupInput, now: Date = new Date()): Promise<AuthResult> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const existing = await repo.findUserByEmail(normalizedEmail);
      if (existing) {
        throw new ConflictError('An account with this email already exists.');
      }

      const passwordHash = await hashPassword(input.password);
      const user = await repo.createUser({
        id: crypto.randomUUID(),
        email: normalizedEmail,
        name: input.name.trim(),
        passwordHash,
      });

      const session = await issueSession(user.id, now);
      return { user, ...session };
    },

    async login(input: LoginInput, now: Date = new Date()): Promise<AuthResult> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const userRow = await repo.findUserByEmail(normalizedEmail);
      if (!userRow) {
        throw new UnauthorizedError('Invalid email or password.');
      }

      const valid = await verifyPassword(input.password, userRow.passwordHash);
      if (!valid) {
        throw new UnauthorizedError('Invalid email or password.');
      }

      const session = await issueSession(userRow.id, now);
      return {
        user: {
          id: userRow.id,
          email: userRow.email,
          name: userRow.name,
          createdAt: userRow.createdAt,
        },
        ...session,
      };
    },

    async logout(token: string | null): Promise<void> {
      if (!token) {
        return;
      }
      await repo.deleteSessionByTokenHash(hashSessionToken(token));
    },

    async verifySessionToken(
      token: string | null,
      now: Date = new Date(),
    ): Promise<ValidSessionRecord | null> {
      if (!token || token.trim().length < 16) {
        return null;
      }
      return repo.findValidSessionByTokenHash(hashSessionToken(token), now);
    },
  };
}

export const authService = createAuthService();
export type AuthService = ReturnType<typeof createAuthService>;
