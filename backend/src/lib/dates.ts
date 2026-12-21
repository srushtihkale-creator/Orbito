export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function nowUtc(): Date {
  return new Date();
}

export function formatDateInTimeZone(date: Date, timeZone = 'Asia/Kolkata'): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function formatDateTimeInTimeZone(date: Date, timeZone = 'Asia/Kolkata'): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'shortOffset',
  });
  return formatter.format(date);
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const partMap = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(partMap.year),
    Number(partMap.month) - 1,
    Number(partMap.day),
    Number(partMap.hour),
    Number(partMap.minute),
    Number(partMap.second),
  );
  return asUtc - date.getTime();
}

/**
 * Returns the numeric UTC offset for `date` in `timeZone` formatted as `±HH:MM` (e.g. `+05:30`).
 */
export function getTimeZoneOffsetIso(date: Date, timeZone = 'Asia/Kolkata'): string {
  const offsetMs = getTimeZoneOffsetMs(date, timeZone);
  const sign = offsetMs >= 0 ? '+' : '-';
  const absMinutes = Math.round(Math.abs(offsetMs) / 60_000);
  const hours = String(Math.floor(absMinutes / 60)).padStart(2, '0');
  const minutes = String(absMinutes % 60).padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
}

/**
 * Converts a local calendar date (`YYYY-MM-DD`) in `timeZone` to the UTC Date
 * representing `00:00:00.000` at the start of that local day.
 */
export function startOfDayInTimeZone(dateStr: string, timeZone = 'Asia/Kolkata'): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const offset1 = getTimeZoneOffsetMs(utcGuess, timeZone);
  const candidate = new Date(utcGuess.getTime() - offset1);
  const offset2 = getTimeZoneOffsetMs(candidate, timeZone);
  return new Date(utcGuess.getTime() - offset2);
}

/**
 * Converts a local calendar date (`YYYY-MM-DD`) in `timeZone` to the UTC Date
 * representing `23:59:59.999` at the end of that local day.
 */
export function endOfDayInTimeZone(dateStr: string, timeZone = 'Asia/Kolkata'): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcNextDay = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));
  const nextDateStr = formatDateInTimeZone(utcNextDay, 'UTC');
  const startOfNext = startOfDayInTimeZone(nextDateStr, timeZone);
  return new Date(startOfNext.getTime() - 1);
}

export function isOverdue(dueDate: Date | null, completed: boolean, now: Date = nowUtc()): boolean {
  if (completed || dueDate === null) {
    return false;
  }
  return dueDate.getTime() < now.getTime();
}

export function addDaysToLocalDate(dateStr: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return formatDateInTimeZone(date, 'UTC');
}

export function listLocalDatesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    dates.push(cursor);
    cursor = addDaysToLocalDate(cursor, 1);
  }
  return dates;
}

/**
 * Returns the Monday (`YYYY-MM-DD`) of the week containing `dateStr` (ISO week).
 */
export function getWeekStartLocalDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const day = date.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDaysToLocalDate(dateStr, diffToMonday);
}

