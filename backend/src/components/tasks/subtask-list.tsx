'use client';

import { useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { api, ApiClientError, type TaskDto } from '@/lib/api-client';
import { useAsyncData } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { Skeleton } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/format';

export function SubtaskList({
  parentId,
  refreshToken = 0,
}: {
  parentId: string;
  refreshToken?: number;
}) {
  const { notify } = useToast();
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, loading, error, reload, setData } = useAsyncData(
    (signal) => api.subtasks.list(parentId, signal),
    [parentId, refreshToken],
  );

  const subtasks = data?.subtasks ?? [];

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    setAdding(true);
    try {
      const res = await api.subtasks.create(parentId, {
        title,
        sortOrder: subtasks.length,
      });
      setData((prev) => ({
        subtasks: [...(prev?.subtasks ?? []), res.subtask],
      }));
      setNewTitle('');
      notify('Subtask added.', 'success');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to add subtask.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (subtask: TaskDto) => {
    setBusyId(subtask.id);
    try {
      const res = await api.subtasks.update(subtask.id, { completed: !subtask.completed });
      setData((prev) => ({
        subtasks: (prev?.subtasks ?? []).map((item) =>
          item.id === subtask.id ? res.subtask : item,
        ),
      }));
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update subtask.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (subtaskId: string) => {
    setBusyId(subtaskId);
    try {
      await api.subtasks.delete(subtaskId);
      setData((prev) => ({
        subtasks: (prev?.subtasks ?? []).filter((item) => item.id !== subtaskId),
      }));
      notify('Subtask removed.', 'info');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete subtask.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-3 border-t border-border pt-3 pl-7">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-medium text-secondary">
          Subtasks {subtasks.length > 0 ? `(${subtasks.filter((s) => s.completed).length}/${subtasks.length})` : ''}
        </p>
      </div>

      {loading ? (
        <div className="space-y-2 py-1">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-6 w-1/2" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-between rounded-md bg-danger-soft/60 px-3 py-2 text-xs text-danger">
          <span>{error.message}</span>
          <button type="button" onClick={() => void reload()} className="font-medium underline">
            Retry
          </button>
        </div>
      ) : subtasks.length > 0 ? (
        <ul className="mb-2.5 space-y-1">
          {subtasks.map((subtask) => (
            <li
              key={subtask.id}
              className="group flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted/70"
            >
              <button
                type="button"
                disabled={busyId === subtask.id}
                onClick={() => void handleToggle(subtask)}
                aria-label={subtask.completed ? `Mark "${subtask.title}" incomplete` : `Complete "${subtask.title}"`}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                    subtask.completed
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface',
                  )}
                >
                  {subtask.completed && <Check className="h-3 w-3" aria-hidden="true" />}
                </span>
                <span
                  className={cn(
                    'truncate text-xs',
                    subtask.completed ? 'text-secondary line-through' : 'text-foreground',
                  )}
                >
                  {subtask.title}
                </span>
              </button>
              <button
                type="button"
                disabled={busyId === subtask.id}
                onClick={() => void handleDelete(subtask.id)}
                aria-label={`Delete subtask "${subtask.title}"`}
                className="rounded-sm p-1 text-secondary opacity-0 transition-opacity hover:bg-danger-soft hover:text-danger group-hover:opacity-100 focus:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-2.5 text-xs text-secondary">No subtasks yet.</p>
      )}

      <form onSubmit={(event) => void handleAdd(event)} className="flex items-center gap-2">
        <Input
          value={newTitle}
          onChange={(event) => setNewTitle(event.target.value)}
          placeholder="Add a subtask…"
          aria-label="New subtask title"
          maxLength={200}
          className="h-8 text-xs"
        />
        <Button type="submit" size="sm" variant="outline" loading={adding} disabled={!newTitle.trim()}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </Button>
      </form>
    </div>
  );
}
