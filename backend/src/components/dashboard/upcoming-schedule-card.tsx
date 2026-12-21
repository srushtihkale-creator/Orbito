import Link from 'next/link';
import { ArrowRight, CalendarDays } from 'lucide-react';
import type { TaskDto } from '@/lib/api-client';
import { DEFAULT_TIMEZONE, formatTimeLabel } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { PriorityBadge } from '@/components/tasks/task-badges';

function formatHeadingParts(dateKey: string) {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return { weekday: '', day: dateKey, month: '' };
  return {
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(date),
    day: new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: 'UTC' }).format(date),
    month: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(date),
  };
}

export function UpcomingScheduleCard({
  byDate,
  loading,
  error,
  timezone = DEFAULT_TIMEZONE,
  onRetry,
}: {
  byDate: Record<string, TaskDto[]>;
  loading: boolean;
  error: string | null;
  timezone?: string;
  onRetry: () => void;
}) {
  const entries = Object.entries(byDate)
    .map(([dateKey, items]) => [dateKey, items.filter((t) => !t.completed)] as const)
    .filter(([, items]) => items.length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 3);

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">Upcoming Schedule</h2>
        <Link
          href="/calendar"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          View calendar
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} className="py-6" />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
          title="No upcoming due dates"
          description="Tasks with due dates in the next 7 days will appear here."
          className="flex-1 py-6"
        />
      ) : (
        <div className="space-y-4">
          {entries.map(([dateKey, items]) => {
            const parts = formatHeadingParts(dateKey);
            return (
              <div key={dateKey} className="flex items-start gap-4">
                <div className="w-12 shrink-0 text-center">
                  <p className="text-[11px] font-medium text-secondary">{parts.weekday}</p>
                  <p className="text-lg leading-6 font-semibold text-foreground tabular-nums">
                    {parts.day}
                  </p>
                  <p className="text-[11px] text-secondary">{parts.month}</p>
                </div>

                <ul className="min-w-0 flex-1 space-y-2 border-l border-border pl-4">
                  {items.slice(0, 3).map((task) => (
                    <li key={task.id} className="relative flex items-center justify-between gap-3">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
                        {task.dueDate && (
                          <p className="text-xs text-secondary">
                            Due {formatTimeLabel(task.dueDate, timezone)}
                          </p>
                        )}
                      </div>
                      <PriorityBadge priority={task.priority} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
