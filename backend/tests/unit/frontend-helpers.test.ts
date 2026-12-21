import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import {
  formatDueBadge,
  formatDurationCompact,
  formatTimerClock,
  getFirstName,
  getGreeting,
  getInitials,
  getMonthGridDates,
  getWeekStartMonday,
  toLocalDateKey,
} from '@/lib/format';

describe('frontend format helpers', () => {
  it('formats greetings in timezone', () => {
    expect(getGreeting(new Date('2026-12-19T03:00:00.000Z'), 'Asia/Kolkata')).toBe('Good morning');
    expect(getGreeting(new Date('2026-12-19T09:00:00.000Z'), 'Asia/Kolkata')).toBe('Good afternoon');
    expect(getGreeting(new Date('2026-12-19T14:00:00.000Z'), 'Asia/Kolkata')).toBe('Good evening');
  });

  it('extracts first name and initials safely', () => {
    expect(getFirstName('Srushti Kale')).toBe('Srushti');
    expect(getFirstName('  ')).toBe('');
    expect(getInitials('Srushti Kale')).toBe('SK');
    expect(getInitials('Orbito')).toBe('OR');
    expect(getInitials('', 'user@example.com')).toBe('US');
  });

  it('computes due badges and overdue status accurately', () => {
    const now = new Date('2026-12-19T10:00:00.000Z');
    expect(formatDueBadge(null, false, 'Asia/Kolkata', now)).toBeNull();
    expect(formatDueBadge('2026-12-19T15:00:00.000Z', false, 'Asia/Kolkata', now)).toMatchObject({
      label: 'Today',
      isOverdue: false,
      isToday: true,
    });
    expect(formatDueBadge('2026-12-19T08:00:00.000Z', false, 'Asia/Kolkata', now)).toMatchObject({
      label: 'Overdue · Today',
      isOverdue: true,
      isToday: true,
    });
    expect(formatDueBadge('2026-12-19T08:00:00.000Z', true, 'Asia/Kolkata', now)).toMatchObject({
      label: 'Today',
      isOverdue: false,
    });
    expect(formatDueBadge('2026-12-20T10:00:00.000Z', false, 'Asia/Kolkata', now)?.label).toBe(
      'Tomorrow',
    );
  });

  it('formats durations, timer clocks, and calendar grids', () => {
    expect(formatDurationCompact(0)).toBe('0m');
    expect(formatDurationCompact(1500)).toBe('25m');
    expect(formatDurationCompact(4800)).toBe('1h 20m');
    expect(formatTimerClock(1500)).toBe('25:00');
    expect(formatTimerClock(65)).toBe('01:05');
    expect(toLocalDateKey('2026-12-19T18:30:00.000Z', 'Asia/Kolkata')).toBe('2026-12-20');
    expect(getWeekStartMonday('2026-12-20')).toBe('2026-12-14');
    const grid = getMonthGridDates(2026, 11);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
  });
});

describe('apiRequest helper', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses structured backend error envelopes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Title is required.',
              details: [{ path: 'title' }],
            },
          }),
          {
            status: 400,
            headers: {
              'content-type': 'application/json',
              'x-request-id': 'req-123',
            },
          },
        ),
      ),
    );

    await expect(apiRequest('/api/tasks', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Title is required.',
      requestId: 'req-123',
    });
  });

  it('returns undefined on 204 No Content', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(apiRequest('/api/tasks/123', { method: 'DELETE' })).resolves.toBeUndefined();
    expect(ApiClientError).toBeDefined();
  });
});
