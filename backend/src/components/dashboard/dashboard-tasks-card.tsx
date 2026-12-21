'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, CheckSquare, Plus } from 'lucide-react';
import { api, ApiClientError, type TaskDto } from '@/lib/api-client';
import { cn, DEFAULT_TIMEZONE, formatDueBadge, toLocalDateKey } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { DueDateBadge } from '@/components/tasks/task-badges';

type QuickTab = 'all' | 'today' | 'upcoming' | 'completed';

export function DashboardTasksCard({
  tasks,
  loading,
  error,
  timezone = DEFAULT_TIMEZONE,
  onRetry,
  onChanged,
}: {
  tasks: TaskDto[];
  loading: boolean;
  error: string | null;
  timezone?: string;
  onRetry: () => void;
  onChanged: () => void;
}) {
  const { notify } = useToast();
  const [tab, setTab] = useState<QuickTab>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const todayKey = toLocalDateKey(new Date(), timezone);

  const filtered = tasks.filter((task) => {
    if (tab === 'completed') return task.completed;
    if (tab === 'today') {
      if (task.completed || !task.dueDate) return false;
      const badge = formatDueBadge(task.dueDate, task.completed, timezone);
      return Boolean(badge && (badge.isToday || badge.isOverdue));
    }
    if (tab === 'upcoming') {
      if (task.completed || !task.dueDate) return false;
      return toLocalDateKey(task.dueDate, timezone) > todayKey;
    }
    return !task.completed;
  });

  const visible = filtered.slice(0, 6);

  const handleToggle = async (task: TaskDto) => {
    setBusyId(task.id);
    try {
      if (task.completed) {
        await api.tasks.update(task.id, { completed: false });
        notify('Task reopened.', 'info');
      } else {
        await api.tasks.complete(task.id);
        notify('Task completed.', 'success');
      }
      onChanged();
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update task.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">My Tasks</h2>
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div role="tablist" aria-label="Dashboard task filter" className="mb-4 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'today', label: 'Today' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Completed' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              'rounded-sm px-3 py-1.5 text-xs font-medium transition-colors',
              tab === item.id
                ? 'bg-accent text-white'
                : 'bg-muted text-secondary hover:text-foreground',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 py-1">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} className="py-6" />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
          title={
            tab === 'completed'
              ? 'No completed tasks yet'
              : tab === 'today'
                ? 'Nothing due today'
                : tab === 'upcoming'
                  ? 'No upcoming dated tasks'
                  : 'Your task list is clear'
          }
          description="Add tasks from the Tasks workspace to see them here."
          action={
            <Link
              href="/tasks"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Open Tasks
            </Link>
          }
          className="flex-1 py-6"
        />
      ) : (
        <ul className="divide-y divide-border">
          {visible.map((task) => (
            <li key={task.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
              <button
                type="button"
                disabled={busyId === task.id}
                onClick={() => void handleToggle(task)}
                aria-label={task.completed ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                    task.completed
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface hover:border-accent',
                  )}
                >
                  {task.completed && <Check className="h-3 w-3" aria-hidden="true" />}
                </span>
                <span
                  className={cn(
                    'truncate text-sm',
                    task.completed ? 'text-secondary line-through' : 'text-foreground',
                  )}
                >
                  {task.title}
                </span>
              </button>
              <div className="shrink-0">
                <DueDateBadge
                  dueDate={task.dueDate}
                  completed={task.completed}
                  timeZone={timezone}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
