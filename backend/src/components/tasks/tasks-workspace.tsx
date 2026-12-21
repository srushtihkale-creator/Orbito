'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckSquare, Columns2, List, Plus, Search } from 'lucide-react';
import { api, ApiClientError, type TaskDto } from '@/lib/api-client';
import { useAsyncData } from '@/lib/hooks';
import type { TaskPriority } from '@/lib/types';
import { cn } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';
import { KanbanBoard } from '@/components/tasks/kanban-board';
import { TaskBreakdownDialog } from '@/components/tasks/task-breakdown-dialog';
import { TaskFormDialog } from '@/components/tasks/task-form-dialog';
import { TaskItem } from '@/components/tasks/task-item';

type StatusFilter = 'all' | 'pending' | 'completed';
type SortBy = 'createdAt' | 'dueDate' | 'priority';
type ViewMode = 'list' | 'board';

export function TasksWorkspace() {
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const initialQuery = searchParams.get('q') ?? '';
  const [status, setStatus] = useState<StatusFilter>('all');
  const [priority, setPriority] = useState<'' | TaskPriority>('');
  const [sortBy, setSortBy] = useState<SortBy>('createdAt');
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskDto | null>(null);
  const [breakdownTask, setBreakdownTask] = useState<TaskDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [subtaskRefresh, setSubtaskRefresh] = useState<Record<string, number>>({});

  const [prevParamQ, setPrevParamQ] = useState(initialQuery);
  if (prevParamQ !== initialQuery) {
    setPrevParamQ(initialQuery);
    setSearchInput(initialQuery);
    setDebouncedQuery(initialQuery);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, loading, error, reload, setData } = useAsyncData(
    (signal) =>
      api.tasks.list(
        {
          status: viewMode === 'board' ? 'all' : status,
          priority: priority || undefined,
          q: debouncedQuery || undefined,
          sortBy,
          sortOrder: sortBy === 'dueDate' ? 'asc' : 'desc',
          limit: 100,
        },
        signal,
      ),
    [viewMode, status, priority, debouncedQuery, sortBy],
  );

  const tasks = data?.tasks ?? [];

  const handleToggleComplete = async (task: TaskDto) => {
    setBusyId(task.id);
    try {
      const res = task.completed
        ? await api.tasks.update(task.id, { completed: false })
        : await api.tasks.complete(task.id);
      setData((prev) => ({
        tasks: (prev?.tasks ?? []).map((item) => (item.id === task.id ? res.task : item)),
      }));
      notify(res.task.completed ? 'Task completed.' : 'Task reopened.', 'success');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update task.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.tasks.delete(deleteTarget.id);
      setData((prev) => ({
        tasks: (prev?.tasks ?? []).filter((item) => item.id !== deleteTarget.id),
      }));
      setDeleteTarget(null);
      notify('Task deleted.', 'info');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete task.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Tasks</h1>
          <p className="mt-1 text-sm text-secondary">
            Organize tasks, manage subtasks, or switch to board view.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="View mode"
            className="flex rounded-md border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors',
                viewMode === 'list' ? 'bg-accent-soft text-accent' : 'text-secondary hover:text-foreground',
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-pressed={viewMode === 'board'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors',
                viewMode === 'board' ? 'bg-accent-soft text-accent' : 'text-secondary hover:text-foreground',
              )}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              Board
            </button>
          </div>

          <Button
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

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {viewMode === 'list' ? (
            <div role="tablist" aria-label="Task status filter" className="flex flex-wrap gap-1.5">
              {(['all', 'pending', 'completed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={status === tab}
                  onClick={() => setStatus(tab)}
                  className={cn(
                    'rounded-sm px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                    status === tab
                      ? 'bg-accent text-white'
                      : 'bg-muted text-secondary hover:text-foreground',
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs font-medium text-secondary">
              Board shows both Pending and Completed tasks.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-secondary"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Filter by keyword…"
                aria-label="Filter tasks by keyword"
                className="h-8.5 pl-8 text-xs"
              />
            </div>

            <Select
              aria-label="Filter by priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as '' | TaskPriority)}
              className="h-8.5 w-36 text-xs"
            >
              <option value="">All priorities</option>
              <option value="HIGH">High priority</option>
              <option value="MEDIUM">Medium priority</option>
              <option value="LOW">Low priority</option>
            </Select>

            <Select
              aria-label="Sort tasks"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortBy)}
              className="h-8.5 w-36 text-xs"
            >
              <option value="createdAt">Newest first</option>
              <option value="dueDate">Due date</option>
              <option value="priority">Priority</option>
            </Select>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((idx) => (
            <Card key={idx} className="p-4">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="mt-2 h-4 w-1/5" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void reload()} />
      ) : tasks.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
            title="No tasks match your view"
            description={
              debouncedQuery || priority || status !== 'all'
                ? 'Try clearing your filters or create a new task.'
                : 'Create your first task to start organizing your orbit.'
            }
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingTask(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create task
              </Button>
            }
          />
        </Card>
      ) : viewMode === 'board' ? (
        <KanbanBoard
          tasks={tasks}
          busyId={busyId}
          onToggleComplete={(task) => void handleToggleComplete(task)}
          onEdit={(task) => {
            setEditingTask(task);
            setFormOpen(true);
          }}
        />
      ) : (
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              busy={busyId === task.id}
              subtaskRefreshToken={subtaskRefresh[task.id] ?? 0}
              onToggleComplete={(item) => void handleToggleComplete(item)}
              onEdit={(item) => {
                setEditingTask(item);
                setFormOpen(true);
              }}
              onDelete={(item) => setDeleteTarget(item)}
              onBreakdown={(item) => setBreakdownTask(item)}
            />
          ))}
        </div>
      )}

      <TaskFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        task={editingTask}
        onSaved={(_saved, mode) => {
          notify(mode === 'create' ? 'Task created.' : 'Task updated.', 'success');
          void reload();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete task?"
        description={
          deleteTarget
            ? `This will permanently delete “${deleteTarget.title}” and any subtasks underneath it.`
            : ''
        }
        confirmLabel="Delete task"
        destructive
        loading={deleting}
      />

      <TaskBreakdownDialog
        open={Boolean(breakdownTask)}
        onClose={() => setBreakdownTask(null)}
        task={breakdownTask}
        onSaved={(taskId) => {
          setSubtaskRefresh((prev) => ({ ...prev, [taskId]: (prev[taskId] ?? 0) + 1 }));
          notify('Subtasks saved.', 'success');
        }}
      />
    </div>
  );
}
