'use client';

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { api, type TaskDto } from '@/lib/api-client';
import { useAsyncData } from '@/lib/hooks';
import {
  cn,
  DEFAULT_TIMEZONE,
  formatTimeLabel,
  getMonthGridDates,
  toLocalDateKey,
} from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { PriorityBadge } from '@/components/tasks/task-badges';
import { TaskFormDialog } from '@/components/tasks/task-form-dialog';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarWorkspace() {
  const { notify } = useToast();
  const todayKey = toLocalDateKey(new Date(), DEFAULT_TIMEZONE);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [editingTask, setEditingTask] = useState<TaskDto | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const gridDates = getMonthGridDates(cursor.year, cursor.month);
  const from = gridDates[0] ?? todayKey;
  const to = gridDates[gridDates.length - 1] ?? todayKey;

  const { data, loading, error, reload } = useAsyncData(
    (signal) => api.calendar.get({ from, to }, signal),
    [from, to],
  );

  const timezone = data?.timezone ?? DEFAULT_TIMEZONE;
  const byDate = data?.byDate ?? {};
  const selectedTasks = byDate[selectedDate] ?? [];

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(cursor.year, cursor.month, 15)));

  const currentMonthPrefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`;

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Calendar</h1>
          <p className="mt-1 text-sm text-secondary">
            Tasks with due dates appear below. Undated tasks remain in your Tasks list.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
              setSelectedDate(toLocalDateKey(now, timezone));
            }}
          >
            Today
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New task
          </Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        <Card className="p-4 sm:p-5 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-foreground">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {error ? (
            <ErrorState message={error.message} onRetry={() => void reload()} />
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[460px]">
                <div className="grid grid-cols-7 border-b border-border pb-2 text-center text-xs font-medium text-secondary">
                  {WEEKDAYS.map((day) => (
                    <div key={day}>{day}</div>
                  ))}
                </div>

                {loading ? (
                  <div className="mt-2 grid grid-cols-7 gap-1.5">
                    {Array.from({ length: 35 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-20 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-7 gap-1.5">
                    {gridDates.map((dateKey) => {
                      const items = byDate[dateKey] ?? [];
                      const isCurrentMonth = dateKey.startsWith(currentMonthPrefix);
                      const isToday = dateKey === todayKey;
                      const isSelected = dateKey === selectedDate;
                      const dayNum = Number(dateKey.slice(8, 10));

                      return (
                        <button
                          key={dateKey}
                          type="button"
                          onClick={() => setSelectedDate(dateKey)}
                          aria-label={`${dateKey}, ${items.length} tasks`}
                          aria-pressed={isSelected}
                          className={cn(
                            'flex h-20 flex-col rounded-md border p-1.5 text-left transition-colors',
                            isSelected
                              ? 'border-accent bg-accent-soft/60'
                              : 'border-border/80 bg-surface hover:bg-muted/60',
                            !isCurrentMonth && 'opacity-45',
                          )}
                        >
                          <span
                            className={cn(
                              'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums',
                              isToday ? 'bg-accent text-white' : 'text-foreground',
                            )}
                          >
                            {dayNum}
                          </span>
                          <div className="mt-1 space-y-0.5 overflow-hidden">
                            {items.slice(0, 2).map((task) => (
                              <div
                                key={task.id}
                                className={cn(
                                  'truncate rounded-[4px] px-1 py-0.5 text-[10px] font-medium',
                                  task.completed
                                    ? 'bg-muted text-secondary line-through'
                                    : 'bg-accent-soft text-accent',
                                )}
                              >
                                {task.title}
                              </div>
                            ))}
                            {items.length > 2 && (
                              <p className="px-1 text-[10px] font-medium text-secondary">
                                +{items.length - 2} more
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5 xl:col-span-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                {new Intl.DateTimeFormat('en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                  timeZone: 'UTC',
                }).format(new Date(`${selectedDate}T12:00:00.000Z`))}
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'} scheduled
              </p>
            </div>
            <CalendarDays className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          </div>

          {selectedTasks.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
              title="No tasks due"
              description="Select another day or add a due date to a task."
              className="py-8"
            />
          ) : (
            <ul className="space-y-2.5">
              {selectedTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setFormOpen(true);
                    }}
                    className="w-full rounded-lg border border-border bg-surface p-3 text-left transition-colors hover:border-accent/50 hover:bg-muted/40"
                  >
                    <p
                      className={cn(
                        'text-sm font-medium',
                        task.completed ? 'text-secondary line-through' : 'text-foreground',
                      )}
                    >
                      {task.title}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <PriorityBadge priority={task.priority} />
                      {task.dueDate && (
                        <span className="text-xs text-secondary">
                          {formatTimeLabel(task.dueDate, timezone)}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <TaskFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        task={editingTask}
        onSaved={(_saved, mode) => {
          notify(mode === 'create' ? 'Task created.' : 'Task updated.', 'success');
          void reload();
        }}
      />
    </div>
  );
}
