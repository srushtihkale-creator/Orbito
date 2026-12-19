import { and, eq, gt, lte } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { sessions, users, type SessionRow, type UserRow } from '@/db/schema';
import type { DbExecutor } from '@/repositories/base';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

export interface ValidSessionRecord {
  sessionId: string;
  expiresAt: Date;
  user: PublicUser;
}

export const authRepository = {
  async createUser(
    input: { id: string; email: string; name: string; passwordHash: string },
    db: DbExecutor = getDb(),
  ): Promise<PublicUser> {
    const now = new Date();
    const [row] = await db
      .insert(users)
      .values({
        id: input.id,
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        createdAt: users.createdAt,
      });
    if (!row) {
      throw new Error('Failed to create user.');
    }
    return row;
  },

  async findUserByEmail(email: string, db: DbExecutor = getDb()): Promise<UserRow | null> {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  },

  async findPublicUserById(id: string, db: DbExecutor = getDb()): Promise<PublicUser | null> {
    const [row] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ?? null;
  },

  async createSession(
    input: { userId: string; tokenHash: string; expiresAt: Date },
    db: DbExecutor = getDb(),
  ): Promise<SessionRow> {
    const [row] = await db
      .insert(sessions)
      .values({
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        createdAt: new Date(),
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create session.');
    }
    return row;
  },

  async findValidSessionByTokenHash(
    tokenHash: string,
    now: Date,
    db: DbExecutor = getDb(),
  ): Promise<ValidSessionRecord | null> {
    const [row] = await db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        userId: users.id,
        email: users.email,
        name: users.name,
        userCreatedAt: users.createdAt,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      sessionId: row.sessionId,
      expiresAt: row.expiresAt,
      user: {
        id: row.userId,
        email: row.email,
        name: row.name,
        createdAt: row.userCreatedAt,
      },
    };
  },

  async deleteSessionByTokenHash(tokenHash: string, db: DbExecutor = getDb()): Promise<void> {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  },

  async deleteExpiredSessions(now: Date, db: DbExecutor = getDb()): Promise<void> {
    await db.delete(sessions).where(lte(sessions.expiresAt, now));
  },
};

export type AuthRepository = typeof authRepository;
