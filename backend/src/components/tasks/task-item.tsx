'use client';

import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ListTree,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { TaskDto } from '@/lib/api-client';
import { cn, formatDueBadge } from '@/lib/format';
import { DueDateBadge, PriorityBadge } from '@/components/tasks/task-badges';
import { SubtaskList } from '@/components/tasks/subtask-list';
import { Button } from '@/components/ui/button';

export interface TaskItemProps {
  task: TaskDto;
  busy?: boolean;
  onToggleComplete: (task: TaskDto) => void;
  onEdit: (task: TaskDto) => void;
  onDelete: (task: TaskDto) => void;
  onBreakdown?: (task: TaskDto) => void;
  subtaskRefreshToken?: number;
}

export function TaskItem({
  task,
  busy = false,
  onToggleComplete,
  onEdit,
  onDelete,
  onBreakdown,
  subtaskRefreshToken = 0,
}: TaskItemProps) {
  const [expanded, setExpanded] = useState(false);
  const [lastRefreshToken, setLastRefreshToken] = useState(subtaskRefreshToken);
  if (subtaskRefreshToken !== lastRefreshToken) {
    setLastRefreshToken(subtaskRefreshToken);
    if (subtaskRefreshToken > 0) {
      setExpanded(true);
    }
  }
  const dueInfo = formatDueBadge(task.dueDate, task.completed);

  return (
    <div
      className={cn(
        'rounded-lg border bg-surface px-4 py-3.5 transition-colors duration-150',
        dueInfo?.isOverdue ? 'border-danger/35' : 'border-border',
        task.completed && 'bg-muted/35',
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => onToggleComplete(task)}
          aria-label={
            task.completed ? `Reopen "${task.title}"` : `Mark "${task.title}" completed`
          }
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
            task.completed
              ? 'border-accent bg-accent text-white'
              : 'border-border bg-surface hover:border-accent',
          )}
        >
          {task.completed && <Check className="h-3 w-3" aria-hidden="true" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p
                className={cn(
                  'text-sm font-medium',
                  task.completed ? 'text-secondary line-through' : 'text-foreground',
                )}
              >
                {task.title}
              </p>
              {task.description && (
                <p className="mt-1 line-clamp-2 text-xs text-secondary">{task.description}</p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                aria-label={expanded ? 'Hide subtasks' : 'Show subtasks'}
                className="h-8 w-8"
              >
                {expanded ? (
                  <ChevronDown className="h-4 w-4 text-secondary" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-secondary" aria-hidden="true" />
                )}
              </Button>
              {onBreakdown && !task.completed && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onBreakdown(task)}
                  aria-label={`Break down "${task.title}"`}
                  title="Suggest subtasks"
                  className="h-8 w-8"
                >
                  <ListTree className="h-4 w-4 text-secondary" aria-hidden="true" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onEdit(task)}
                aria-label={`Edit "${task.title}"`}
                className="h-8 w-8"
              >
                <Pencil className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onDelete(task)}
                aria-label={`Delete "${task.title}"`}
                className="h-8 w-8 hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <PriorityBadge priority={task.priority} />
            <DueDateBadge dueDate={task.dueDate} completed={task.completed} />
          </div>
        </div>
      </div>

      {expanded && <SubtaskList parentId={task.id} refreshToken={subtaskRefreshToken} />}
    </div>
  );
}
