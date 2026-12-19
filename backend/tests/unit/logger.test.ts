import { describe, expect, it, vi } from 'vitest';
import { extractSessionToken, SESSION_COOKIE_NAME } from '@/lib/current-user';
import { logger } from '@/lib/logger';

describe('logger redaction (NFR-SEC-001)', () => {
  it('redacts sensitive metadata keys', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logger.info('config check', {
      requestId: 'req-1',
      database_url: 'postgres://secret',
      apiKey: 'sk-secret',
      nested: { password: 'pw', safe: 'ok' },
    });

    expect(logSpy).toHaveBeenCalledTimes(1);
    const serialized = String(logSpy.mock.calls[0]?.[0] ?? '');
    expect(serialized).not.toContain('postgres://secret');
    expect(serialized).not.toContain('sk-secret');
    expect(serialized).not.toContain('"pw"');
    expect(serialized).toContain('[REDACTED]');
    expect(serialized).toContain('"safe":"ok"');
  });
});

describe('session cookie extraction (FR-AUTH-002)', () => {
  it('extracts only the orbito_session cookie value', () => {
    const req = new Request('http://localhost:3000/api/tasks', {
      headers: {
        cookie: `theme=dark; ${SESSION_COOKIE_NAME}=tok_abc123; other=xyz`,
      },
    });
    expect(extractSessionToken(req)).toBe('tok_abc123');
  });

  it('returns null when cookie is missing', () => {
    const req = new Request('http://localhost:3000/api/tasks');
    expect(extractSessionToken(req)).toBeNull();
  });
});
