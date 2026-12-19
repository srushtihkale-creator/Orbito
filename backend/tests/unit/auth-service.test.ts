import { describe, expect, it, vi } from 'vitest';
import { ConflictError, UnauthorizedError } from '@/lib/errors';
import { hashPassword, hashSessionToken, verifyPassword } from '@/lib/password';
import type { AuthRepository } from '@/repositories/auth.repository';
import { createAuthService } from '@/services/auth.service';

describe('password hashing (FR-AUTH-004)', () => {
  it('hashes with per-user salt and verifies accurately', async () => {
    const hash1 = await hashPassword('CorrectHorseBattery1!');
    const hash2 = await hashPassword('CorrectHorseBattery1!');

    expect(hash1).not.toBe('CorrectHorseBattery1!');
    expect(hash1).not.toBe(hash2);
    expect(hash1.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('CorrectHorseBattery1!', hash1)).toBe(true);
    expect(await verifyPassword('WrongPassword', hash1)).toBe(false);
    expect(await verifyPassword('anything', 'invalid-format')).toBe(false);
  });
});

describe('AuthService (FR-AUTH-001..005)', () => {
  function makeRepo(overrides: Partial<AuthRepository> = {}): AuthRepository {
    return {
      createUser: vi.fn(),
      findUserByEmail: vi.fn(),
      findPublicUserById: vi.fn(),
      createSession: vi.fn(),
      findValidSessionByTokenHash: vi.fn(),
      deleteSessionByTokenHash: vi.fn(),
      deleteExpiredSessions: vi.fn(),
      ...overrides,
    };
  }

  it('rejects duplicate email signup with ConflictError', async () => {
    const repo = makeRepo({
      findUserByEmail: vi.fn().mockResolvedValue({ id: 'u1', email: 'a@example.com' }),
    });
    await expect(
      createAuthService(repo).signup({
        name: 'Alice',
        email: 'a@example.com',
        password: 'StrongPassword123',
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('stores only SHA-256 token hash on signup and never returns passwordHash', async () => {
    const createdUser = {
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      createdAt: new Date(),
    };
    const repo = makeRepo({
      findUserByEmail: vi.fn().mockResolvedValue(null),
      createUser: vi.fn().mockResolvedValue(createdUser),
      createSession: vi.fn().mockResolvedValue({ id: 's1' }),
    });

    const result = await createAuthService(repo).signup({
      name: 'Alice',
      email: 'Alice@Example.com',
      password: 'StrongPassword123',
    });

    expect(result.user).toEqual(createdUser);
    expect(result.token.length).toBeGreaterThanOrEqual(32);
    expect(repo.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        tokenHash: hashSessionToken(result.token),
      }),
    );
  });

  it('returns generic UnauthorizedError for unknown email or bad password', async () => {
    const passwordHash = await hashPassword('RealPassword123!');
    const repo = makeRepo({
      findUserByEmail: vi
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'u1',
          email: 'a@example.com',
          name: 'A',
          passwordHash,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    });
    const service = createAuthService(repo);

    await expect(
      service.login({ email: 'missing@example.com', password: 'pw' }),
    ).rejects.toThrow(UnauthorizedError);
    await expect(
      service.login({ email: 'a@example.com', password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedError);
  });
});
