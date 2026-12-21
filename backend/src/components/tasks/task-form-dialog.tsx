'use client';

import { useState, type FormEvent } from 'react';
import { api, ApiClientError, type TaskDto } from '@/lib/api-client';
import { fromDatetimeLocalInput, toDatetimeLocalInput } from '@/lib/format';
import type { TaskPriority } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form-controls';

export interface TaskFormDialogProps {
  open: boolean;
  onClose: () => void;
  task?: TaskDto | null;
  onSaved: (saved: TaskDto, mode: 'create' | 'edit') => void;
}

export function TaskFormDialog({ open, onClose, task, onSaved }: TaskFormDialogProps) {
  const isEdit = Boolean(task);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'MEDIUM');
  const [dueLocal, setDueLocal] = useState(toDatetimeLocalInput(task?.dueDate ?? null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const taskKey = open ? (task?.id ?? 'new') : 'closed';
  const [prevKey, setPrevKey] = useState(taskKey);
  if (prevKey !== taskKey) {
    setPrevKey(taskKey);
    if (open) {
      setTitle(task?.title ?? '');
      setDescription(task?.description ?? '');
      setPriority(task?.priority ?? 'MEDIUM');
      setDueLocal(toDatetimeLocalInput(task?.dueDate ?? null));
      setError(null);
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Task title is required.');
      return;
    }

    const dueDate = fromDatetimeLocalInput(dueLocal);
    if (dueLocal.trim() && !dueDate) {
      setError('Please enter a valid due date and time.');
      return;
    }

    setSaving(true);
    try {
      if (task) {
        const res = await api.tasks.update(task.id, {
          title: trimmedTitle,
          description: description.trim() || null,
          priority,
          dueDate,
        });
        onSaved(res.task, 'edit');
      } else {
        const res = await api.tasks.create({
          title: trimmedTitle,
          description: description.trim() || undefined,
          priority,
          dueDate,
        });
        onSaved(res.task, 'create');
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to save task. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit task' : 'New task'}
      description={
        isEdit
          ? 'Update the details for this task.'
          : 'Add a task with optional priority and due date.'
      }
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <Field label="Title" htmlFor="task-title">
          <Input
            id="task-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g., Prepare quarterly roadmap"
            maxLength={200}
            required
          />
        </Field>

        <Field label="Description" htmlFor="task-desc">
          <Textarea
            id="task-desc"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Optional context, links, or notes"
            maxLength={2000}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority" htmlFor="task-priority">
            <Select
              id="task-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as TaskPriority)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </Select>
          </Field>

          <Field label="Due date & time" htmlFor="task-due">
            <Input
              id="task-due"
              type="datetime-local"
              value={dueLocal}
              onChange={(event) => setDueLocal(event.target.value)}
            />
          </Field>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Create task'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
