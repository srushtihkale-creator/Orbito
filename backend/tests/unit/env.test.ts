import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/lib/env';

describe('env validation (NFR-SEC-001)', () => {
  it('accepts valid postgres URL and applies defaults without AI keys in Phase 0', () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://user:pass@localhost:5432/orbito_dev',
    });

    expect(env.APP_TIMEZONE).toBe('Asia/Kolkata');
    expect(env.MAX_AGENT_STEPS).toBe(8);
    expect(env.MAX_HISTORY_MESSAGES).toBe(30);
    expect(env.MAX_OUTPUT_TOKENS).toBe(1024);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.AI_PROVIDER).toBeUndefined();
  });

  it('rejects missing or invalid DATABASE_URL without leaking the raw value', () => {
    const secretLike = 'mysql://secret-user:super-secret@localhost/db';
    expect(() =>
      parseEnv({
        NODE_ENV: 'test',
        DATABASE_URL: secretLike,
      }),
    ).toThrow(/DATABASE_URL/);

    try {
      parseEnv({
        NODE_ENV: 'test',
        DATABASE_URL: secretLike,
      });
    } catch (error) {
      expect(String(error)).not.toContain('super-secret');
    }
  });

  it('rejects invalid IANA timezone', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://user:pass@localhost:5432/orbito_dev',
        APP_TIMEZONE: 'Mars/Olympus',
      }),
    ).toThrow(/APP_TIMEZONE/);
  });

  it('treats empty optional AI key strings as undefined', () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/orbito_dev',
      AI_PROVIDER: 'google',
      AI_MODEL: '   ',
      GEMINI_API_KEY: '',
      GOOGLE_GENERATIVE_AI_API_KEY: '   ',
    });

    expect(env.AI_PROVIDER).toBe('google');
    expect(env.AI_MODEL).toBeUndefined();
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.GOOGLE_GENERATIVE_AI_API_KEY).toBeUndefined();
  });

  it('rejects non-google AI_PROVIDER values', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/orbito_dev',
        AI_PROVIDER: 'anthropic',
      }),
    ).toThrow(/AI_PROVIDER/);
  });
});
