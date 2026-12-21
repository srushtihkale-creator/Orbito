export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export function getGreeting(date: Date = new Date(), timeZone = DEFAULT_TIMEZONE): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone,
  }).format(date);
  const hour = Number(hourStr) % 24;

  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getFirstName(fullName: string | null | undefined): string {
  if (!fullName) return '';
  const trimmed = fullName.trim();
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

export function getInitials(fullName: string | null | undefined, email?: string): string {
  const source = (fullName ?? '').trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return 'OR';
}

export function toLocalDateKey(dateInput: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function shiftLocalDateKey(dateKey: string, deltaDays: number): string {
  const base = Date.parse(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(base)) return dateKey;
  const shifted = new Date(base + deltaDays * 86_400_000);
  return shifted.toISOString().slice(0, 10);
}

export function formatDueBadge(
  dueDateIso: string | null,
  completed: boolean,
  timeZone = DEFAULT_TIMEZONE,
  now: Date = new Date(),
): { label: string; isOverdue: boolean; isToday: boolean } | null {
  if (!dueDateIso) return null;
  const due = new Date(dueDateIso);
  if (Number.isNaN(due.getTime())) return null;

  const dueKey = toLocalDateKey(due, timeZone);
  const todayKey = toLocalDateKey(now, timeZone);
  const tomorrowKey = shiftLocalDateKey(todayKey, 1);
  const isOverdue = !completed && due.getTime() < now.getTime();
  const isToday = dueKey === todayKey;

  if (isToday) {
    return { label: isOverdue ? 'Overdue · Today' : 'Today', isOverdue, isToday: true };
  }
  if (dueKey === tomorrowKey) {
    return { label: 'Tomorrow', isOverdue: false, isToday: false };
  }

  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone,
  }).format(due);

  return { label: isOverdue ? `Overdue · ${formatted}` : formatted, isOverdue, isToday: false };
}

export function formatDateTimeLabel(iso: string | null, timeZone = DEFAULT_TIMEZONE): string {
  if (!iso) return 'No due date';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(date);
}

export function formatTimeLabel(iso: string | null, timeZone = DEFAULT_TIMEZONE): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(date);
}

export function formatDayShort(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(date);
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function formatTimerClock(secondsRemaining: number): string {
  const safe = Math.max(0, Math.floor(secondsRemaining));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function toDatetimeLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1, 12));
  const dayOfWeek = firstDay.getUTCDay(); // 0 = Sun
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const gridStart = new Date(firstDay.getTime() - mondayOffset * 86_400_000);

  const cells: string[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getTime() + i * 86_400_000);
    cells.push(d.toISOString().slice(0, 10));
  }
  return cells;
}

export function getWeekStartMonday(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  const day = date.getUTCDay();
  const offset = day === 0 ? 6 : day - 1;
  return shiftLocalDateKey(dateKey, -offset);
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
