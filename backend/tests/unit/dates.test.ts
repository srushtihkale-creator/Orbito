import { describe, expect, it } from 'vitest';
import {
  endOfDayInTimeZone,
  formatDateInTimeZone,
  getTimeZoneOffsetIso,
  isOverdue,
  startOfDayInTimeZone,
} from '@/lib/dates';

describe('date helpers (NFR-I18N-001)', () => {
  it('formats UTC timestamps in the configured timezone', () => {
    // 2026-12-19T20:00:00Z is 2026-12-20 01:30 IST (+05:30)
    const utcDate = new Date('2026-12-19T20:00:00.000Z');
    expect(formatDateInTimeZone(utcDate, 'Asia/Kolkata')).toBe('2026-12-20');
    expect(formatDateInTimeZone(utcDate, 'UTC')).toBe('2026-12-19');
  });

  it('returns ISO numeric UTC offsets for timezones', () => {
    const sample = new Date('2026-12-21T07:00:00.000Z');
    expect(getTimeZoneOffsetIso(sample, 'Asia/Kolkata')).toBe('+05:30');
    expect(getTimeZoneOffsetIso(sample, 'UTC')).toBe('+00:00');
    expect(getTimeZoneOffsetIso(sample, 'America/New_York')).toBe('-05:00');
  });

  it('computes start and end of local day in Asia/Kolkata', () => {
    const start = startOfDayInTimeZone('2026-12-19', 'Asia/Kolkata');
    const end = endOfDayInTimeZone('2026-12-19', 'Asia/Kolkata');

    expect(start.toISOString()).toBe('2026-12-18T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-19T18:29:59.999Z');
  });

  it('determines overdue state accurately', () => {
    const now = new Date('2026-12-19T12:00:00.000Z');
    expect(isOverdue(new Date('2026-12-19T11:59:59.000Z'), false, now)).toBe(true);
    expect(isOverdue(new Date('2026-12-19T11:59:59.000Z'), true, now)).toBe(false);
    expect(isOverdue(new Date('2026-12-19T12:00:01.000Z'), false, now)).toBe(false);
    expect(isOverdue(null, false, now)).toBe(false);
  });
});
