'use client';

import { useState } from 'react';
import { api, ApiClientError, type BreakdownSuggestionDto, type TaskDto } from '@/lib/api-client';
import { Check, ListTree, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form-controls';
import { PriorityBadge } from '@/components/tasks/task-badges';
import type { TaskPriority } from '@/lib/types';

export interface TaskBreakdownDialogProps {
  open: boolean;
  onClose: () => void;
  task: TaskDto | null;
  onSaved: (taskId: string) => void;
}

export function TaskBreakdownDialog({ open, onClose, task, onSaved }: TaskBreakdownDialogProps) {
  const [maxSubtasks, setMaxSubtasks] = useState(5);
  const [suggestions, setSuggestions] = useState<Array<BreakdownSuggestionDto & { selected: boolean }>>([]);
  const [rationale, setRationale] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!task) return;
    setGenerating(true);
    setError(null);
    setRationale(null);
    try {
      const res = await api.ai.breakdown(task.id, { maxSubtasks });
      setSuggestions(res.suggestions.map((s) => ({ ...s, selected: true })));
      setRationale(res.rationale ?? null);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MODEL_UNAVAILABLE') {
        setError(
          'AI suggestions are currently unavailable because the model provider is not configured on this server. You can still add subtasks manually under the task.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to generate breakdown suggestions.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!task) return;
    const chosen = suggestions.filter((s) => s.selected && s.title.trim().length > 0);
    if (chosen.length === 0) {
      setError('Select at least one subtask to save.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.ai.saveBreakdown(task.id, {
        subtasks: chosen.map((item, idx) => ({
          title: item.title.trim(),
          description: item.description?.trim() || undefined,
          priority: item.priority,
          sortOrder: idx,
        })),
      });
      setSuggestions([]);
      setRationale(null);
      onSaved(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save subtasks.');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setError(null);
    setSuggestions([]);
    setRationale(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Break down task"
      description={
        task ? `Generate optional subtask suggestions for “${task.title}”. Nothing is saved until you confirm.` : undefined
      }
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Max suggestions" htmlFor="breakdown-max" className="w-36">
            <Select
              id="breakdown-max"
              value={maxSubtasks}
              onChange={(event) => setMaxSubtasks(Number(event.target.value))}
            >
              {[3, 4, 5, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n} subtasks
                </option>
              ))}
            </Select>
          </Field>
          <Button onClick={() => void handleGenerate()} loading={generating} variant="secondary">
            <ListTree className="h-4 w-4" aria-hidden="true" />
            Propose subtasks
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger"
          >
            {error}
          </div>
        )}

        {rationale && (
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-secondary">{rationale}</p>
        )}

        {suggestions.length > 0 && (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {suggestions.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-lg border border-border bg-surface p-3"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSuggestions((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, selected: !s.selected } : s)),
                    )
                  }
                  aria-label={item.selected ? 'Deselect subtask' : 'Select subtask'}
                  className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                    item.selected
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface'
                  }`}
                >
                  {item.selected && <Check className="h-3 w-3" aria-hidden="true" />}
                </button>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Input
                    value={item.title}
                    onChange={(event) =>
                      setSuggestions((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, title: event.target.value } : s)),
                      )
                    }
                    aria-label={`Subtask ${idx + 1} title`}
                    className="h-8 text-xs font-medium"
                  />
                  {item.description && (
                    <p className="px-0.5 text-[11px] leading-4 text-secondary">
                      {item.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <PriorityBadge priority={item.priority} />
                    <Select
                      value={item.priority}
                      aria-label={`Subtask ${idx + 1} priority`}
                      onChange={(event) =>
                        setSuggestions((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, priority: event.target.value as TaskPriority } : s,
                          ),
                        )
                      }
                      className="h-7 w-28 text-xs"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                    </Select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSuggestions((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove suggestion"
                  className="rounded-sm p-1 text-secondary hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
          <Button variant="outline" onClick={handleClose} disabled={saving}>
            Close
          </Button>
          {suggestions.length > 0 && (
            <Button onClick={() => void handleSave()} loading={saving}>
              Save selected ({suggestions.filter((s) => s.selected).length})
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
