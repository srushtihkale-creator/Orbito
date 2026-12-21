'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CalendarClock, CheckCircle2 } from 'lucide-react';
import { api, type TaskDto } from '@/lib/api-client';
import { DEFAULT_TIMEZONE, formatDueBadge } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';

export function NotificationsPopover() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<TaskDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetchDue = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.tasks.list(
          { status: 'pending', sortBy: 'dueDate', sortOrder: 'asc', limit: 25 },
          controller.signal,
        );
        const flagged = res.tasks.filter((task) => {
          const badge = formatDueBadge(task.dueDate, task.completed, DEFAULT_TIMEZONE);
          return badge !== null && (badge.isOverdue || badge.isToday);
        });
        setItems(flagged);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to check reminders.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void fetchDue();
    return () => controller.abort();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const overdueCount = items.filter(
    (task) => formatDueBadge(task.dueDate, task.completed, DEFAULT_TIMEZONE)?.isOverdue,
  ).length;

  return (
    <div ref={containerRef} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          items.length > 0 ? `Reminders (${items.length} due or overdue)` : 'Reminders'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative"
      >
        <Bell className="h-[18px] w-[18px] text-foreground" aria-hidden="true" />
        {items.length > 0 && (
          <span
            aria-hidden="true"
            className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${
              overdueCount > 0 ? 'bg-danger' : 'bg-accent'
            }`}
          />
        )}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="Due and overdue reminders"
          className="absolute right-0 z-40 mt-2 w-80 rounded-lg border border-border bg-surface p-3 shadow-[var(--shadow-elevated)]"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <h3 className="text-xs font-semibold text-foreground">Reminders</h3>
            <span className="text-xs text-secondary">{items.length} due</span>
          </div>

          {loading ? (
            <p className="px-1 py-6 text-center text-xs text-secondary">Checking your tasks…</p>
          ) : error ? (
            <p className="px-1 py-4 text-center text-xs text-danger">{error}</p>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-6 text-center">
              <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
              <p className="text-xs font-medium text-foreground">All caught up</p>
              <p className="text-xs text-secondary">No overdue or due-today tasks right now.</p>
            </div>
          ) : (
            <ul className="max-h-72 divide-y divide-border overflow-y-auto">
              {items.map((task) => {
                const badge = formatDueBadge(task.dueDate, task.completed, DEFAULT_TIMEZONE);
                return (
                  <li key={task.id} className="py-2.5 first:pt-1 last:pb-1">
                    <Link
                      href="/tasks"
                      onClick={() => setOpen(false)}
                      className="flex items-start justify-between gap-2 rounded-sm px-1 py-0.5 hover:bg-muted"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">{task.title}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-secondary">
                          <CalendarClock className="h-3 w-3" aria-hidden="true" />
                          {badge?.label ?? 'Due soon'}
                        </p>
                      </div>
                      <Badge tone={badge?.isOverdue ? 'danger' : 'accent'}>
                        {badge?.isOverdue ? 'Overdue' : 'Today'}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-2 border-t border-border pt-2">
            <Link
              href="/tasks"
              onClick={() => setOpen(false)}
              className="block rounded-sm py-1 text-center text-xs font-medium text-accent hover:bg-accent-soft"
            >
              Open all tasks
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
