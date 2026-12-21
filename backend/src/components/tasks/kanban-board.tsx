'use client';

import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { TaskDto } from '@/lib/api-client';
import { cn } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DueDateBadge, PriorityBadge } from '@/components/tasks/task-badges';

export interface KanbanBoardProps {
  tasks: TaskDto[];
  busyId: string | null;
  onToggleComplete: (task: TaskDto) => void;
  onEdit: (task: TaskDto) => void;
}

export function KanbanBoard({ tasks, busyId, onToggleComplete, onEdit }: KanbanBoardProps) {
  const pending = tasks.filter((t) => !t.completed);
  const completed = tasks.filter((t) => t.completed);

  const renderColumn = (title: string, items: TaskDto[], isCompletedColumn: boolean) => (
    <Card className="flex flex-col bg-muted/40 p-4">
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <span className="rounded-sm bg-surface px-2 py-0.5 text-xs font-medium text-secondary">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface/60 px-4 py-8 text-center text-xs text-secondary">
          {isCompletedColumn ? 'No completed tasks yet.' : 'No pending tasks.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((task) => (
            <div
              key={task.id}
              className="rounded-lg border border-border bg-surface p-3.5 shadow-[var(--shadow-card)]"
            >
              <button
                type="button"
                onClick={() => onEdit(task)}
                className={cn(
                  'block w-full text-left text-sm font-medium hover:text-accent',
                  task.completed ? 'text-secondary line-through' : 'text-foreground',
                )}
              >
                {task.title}
              </button>
              {task.description && (
                <p className="mt-1 line-clamp-2 text-xs text-secondary">{task.description}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={task.priority} />
                  <DueDateBadge dueDate={task.dueDate} completed={task.completed} />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  loading={busyId === task.id}
                  onClick={() => onToggleComplete(task)}
                  className="h-7 px-2.5 text-xs"
                >
                  {isCompletedColumn ? (
                    <>
                      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                      Reopen
                    </>
                  ) : (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Done
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {renderColumn('Pending', pending, false)}
      {renderColumn('Completed', completed, true)}
    </div>
  );
}
