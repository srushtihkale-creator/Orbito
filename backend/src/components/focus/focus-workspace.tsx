'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api-client';
import { readFocusPreferences, useAsyncData, writeFocusPreferences } from '@/lib/hooks';
import type { FocusSessionType } from '@/lib/types';
import { cn, formatDateTimeLabel, formatDurationCompact } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { Field, Input, Select } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';
import { TimerRing } from '@/components/focus/timer-ring';

const MODE_LABELS: Record<FocusSessionType, string> = {
  FOCUS: 'Focus',
  SHORT_BREAK: 'Short break',
  LONG_BREAK: 'Long break',
};

export function FocusWorkspace() {
  const { notify } = useToast();
  const [prefs, setPrefs] = useState(() => readFocusPreferences());
  const [mode, setMode] = useState<FocusSessionType>('FOCUS');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const durationForMode = (target: FocusSessionType, p = prefs) =>
    (target === 'FOCUS'
      ? p.focusMinutes
      : target === 'SHORT_BREAK'
        ? p.shortBreakMinutes
        : p.longBreakMinutes) * 60;

  const totalSeconds = durationForMode(mode);
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const tasksState = useAsyncData(
    (signal) => api.tasks.list({ status: 'pending', limit: 100 }, signal),
    [],
  );
  const historyState = useAsyncData(
    (signal) => api.focusSessions.list({ limit: 30 }, signal),
    [refreshTick],
  );

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (remaining !== 0 || !running) return;
    const activeId = sessionId;
    window.setTimeout(() => {
      setRunning(false);
      setSessionId(null);
      if (activeId) {
        api.focusSessions
          .finish(activeId, { status: 'COMPLETED' })
          .then(() => {
            notify(`${MODE_LABELS[mode]} session completed.`, 'success');
            setRefreshTick((t) => t + 1);
          })
          .catch(() => {
            notify('Session ended, but could not record completion.', 'error');
          });
      }
    }, 0);
  }, [remaining, running, sessionId, mode, notify]);

  const handleModeChange = (nextMode: FocusSessionType) => {
    if (running) return;
    setMode(nextMode);
    setSessionId(null);
    setRemaining(durationForMode(nextMode));
  };

  const handlePrefChange = (key: 'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes', raw: string) => {
    const val = Math.min(120, Math.max(1, Number(raw) || 1));
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    writeFocusPreferences(next);
    if (!running && !sessionId) {
      setRemaining(durationForMode(mode, next));
    }
  };

  const handleStartPause = async () => {
    if (running) {
      setRunning(false);
      return;
    }

    if (!sessionId) {
      setStarting(true);
      try {
        const res = await api.focusSessions.start({
          taskId: selectedTaskId || null,
          sessionType: mode,
          durationSeconds: Math.max(60, totalSeconds),
        });
        setSessionId(res.session.id);
        setRemaining(remaining === 0 ? totalSeconds : remaining);
        setRunning(true);
      } catch (err) {
        notify(err instanceof ApiClientError ? err.message : 'Unable to start session.', 'error');
      } finally {
        setStarting(false);
      }
    } else {
      setRunning(true);
    }
  };

  const handleReset = async () => {
    const activeId = sessionId;
    setRunning(false);
    setSessionId(null);
    setRemaining(totalSeconds);
    if (activeId) {
      try {
        await api.focusSessions.finish(activeId, { status: 'CANCELLED' });
        setRefreshTick((t) => t + 1);
        notify('Focus session cancelled.', 'info');
      } catch {
        // Ignore if already finalized.
      }
    }
  };

  const handleCompleteEarly = async () => {
    if (!sessionId) return;
    const activeId = sessionId;
    setRunning(false);
    setSessionId(null);
    setRemaining(totalSeconds);
    try {
      await api.focusSessions.finish(activeId, { status: 'COMPLETED' });
      setRefreshTick((t) => t + 1);
      notify('Session marked completed.', 'success');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to complete session.', 'error');
    }
  };

  const taskMap = new Map((tasksState.data?.tasks ?? []).map((t) => [t.id, t.title]));
  const stats = historyState.data?.stats;
  const sessions = historyState.data?.sessions ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Focus Timer</h1>
        <p className="mt-1 text-sm text-secondary">
          Run calm Pomodoro sessions linked to your tasks with persistent session history.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="flex flex-col items-center p-6 sm:p-8 lg:col-span-7">
          <div
            role="tablist"
            aria-label="Timer session type"
            className="mb-7 flex flex-wrap justify-center gap-1.5 rounded-md border border-border bg-muted/50 p-1"
          >
            {(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK'] as const).map((type) => (
              <button
                key={type}
                type="button"
                role="tab"
                disabled={running}
                aria-selected={mode === type}
                onClick={() => handleModeChange(type)}
                className={cn(
                  'rounded-sm px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60',
                  mode === type
                    ? 'bg-accent text-white'
                    : 'text-secondary hover:text-foreground',
                )}
              >
                {MODE_LABELS[type]}
              </button>
            ))}
          </div>

          <TimerRing
            secondsRemaining={remaining}
            totalSeconds={totalSeconds}
            size={236}
            label={running ? `${MODE_LABELS[mode]} in progress` : MODE_LABELS[mode]}
          />

          <div className="mt-6 w-full max-w-sm">
            <Field label="Link to pending task (optional)" htmlFor="focus-task-select">
              <Select
                id="focus-task-select"
                value={selectedTaskId}
                disabled={Boolean(sessionId)}
                onChange={(event) => setSelectedTaskId(event.target.value)}
              >
                <option value="">No specific task</option>
                {(tasksState.data?.tasks ?? []).map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Button size="lg" onClick={() => void handleStartPause()} loading={starting} className="min-w-[152px]">
              {running ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {sessionId ? 'Resume' : 'Start session'}
                </>
              )}
            </Button>
            {sessionId && (
              <Button variant="secondary" size="lg" onClick={() => void handleCompleteEarly()}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Finish
              </Button>
            )}
            <Button
              variant="outline"
              size="lg"
              onClick={() => void handleReset()}
              aria-label="Reset timer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </Button>
          </div>

          <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3 border-t border-border pt-6">
            <Field label="Focus (min)" htmlFor="cfg-focus">
              <Input
                id="cfg-focus"
                type="number"
                min={1}
                max={120}
                value={prefs.focusMinutes}
                onChange={(e) => handlePrefChange('focusMinutes', e.target.value)}
                disabled={running}
              />
            </Field>
            <Field label="Short (min)" htmlFor="cfg-short">
              <Input
                id="cfg-short"
                type="number"
                min={1}
                max={60}
                value={prefs.shortBreakMinutes}
                onChange={(e) => handlePrefChange('shortBreakMinutes', e.target.value)}
                disabled={running}
              />
            </Field>
            <Field label="Long (min)" htmlFor="cfg-long">
              <Input
                id="cfg-long"
                type="number"
                min={1}
                max={60}
                value={prefs.longBreakMinutes}
                onChange={(e) => handlePrefChange('longBreakMinutes', e.target.value)}
                disabled={running}
              />
            </Field>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-4">
              <div className="flex items-center gap-2 text-secondary">
                <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
                <span className="text-xs font-medium">Total focus time</span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
                {historyState.loading
                  ? '—'
                  : formatDurationCompact(stats?.totalFocusSeconds ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2 text-secondary">
                <Timer className="h-4 w-4 text-accent" aria-hidden="true" />
                <span className="text-xs font-medium">Completed</span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
                {historyState.loading ? '—' : (stats?.completedFocusSessions ?? 0)}
              </p>
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="mb-4 text-[15px] font-semibold text-foreground">Session History</h2>
            {historyState.loading ? (
              <div className="space-y-2.5">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : historyState.error ? (
              <ErrorState
                message={historyState.error.message}
                onRetry={() => void historyState.reload()}
              />
            ) : sessions.length === 0 ? (
              <EmptyState
                icon={<Timer className="h-5 w-5" aria-hidden="true" />}
                title="No sessions recorded yet"
                description="Start a focus timer session to track your deep work."
                className="py-6"
              />
            ) : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {sessions.map((session) => (
                  <li key={session.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {MODE_LABELS[session.sessionType]}
                        {session.taskId && taskMap.get(session.taskId)
                          ? ` · ${taskMap.get(session.taskId)}`
                          : ''}
                      </p>
                      <p className="text-xs text-secondary">
                        {formatDateTimeLabel(session.startedAt)} ·{' '}
                        {formatDurationCompact(session.durationSeconds)}
                      </p>
                    </div>
                    <Badge
                      tone={
                        session.status === 'COMPLETED'
                          ? 'success'
                          : session.status === 'CANCELLED'
                            ? 'neutral'
                            : 'accent'
                      }
                    >
                      {session.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
