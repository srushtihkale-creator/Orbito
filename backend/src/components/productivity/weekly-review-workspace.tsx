'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api-client';
import { useAsyncData } from '@/lib/hooks';
import {
  DEFAULT_TIMEZONE,
  formatDateTimeLabel,
  getWeekStartMonday,
  shiftLocalDateKey,
  toLocalDateKey,
} from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { DueDateBadge, PriorityBadge } from '@/components/tasks/task-badges';

export function WeeklyReviewWorkspace() {
  const todayKey = toLocalDateKey(new Date(), DEFAULT_TIMEZONE);
  const [weekStart, setWeekStart] = useState(() => getWeekStartMonday(todayKey));
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsyncData(
    (signal) => api.ai.weeklyReview({ weekStart, includeAi: false }, signal),
    [weekStart],
  );

  const handleGenerateSummary = async () => {
    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await api.ai.weeklyReview({ weekStart, includeAi: true });
      setAiSummary(res.summary);
      if (!res.summary) {
        setAiNotice('No narrative summary was returned.');
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MODEL_UNAVAILABLE') {
        setAiNotice(
          'Narrative summary is unavailable because no model provider is configured on this server. The completion and pending metrics below are computed directly from your database.',
        );
      } else {
        setAiNotice(err instanceof Error ? err.message : 'Unable to generate summary right now.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const shiftWeek = (deltaWeeks: number) => {
    setWeekStart((prev) => shiftLocalDateKey(prev, deltaWeeks * 7));
    setAiSummary(null);
    setAiNotice(null);
  };

  const facts = data?.facts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Weekly Review</h1>
          <p className="mt-1 text-sm text-secondary">
            Strict Monday–Sunday completion summary based on actual task completion timestamps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => shiftWeek(-1)}
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="px-2 text-xs font-medium text-foreground tabular-nums">
              {facts ? `${facts.weekStart} – ${facts.weekEnd}` : weekStart}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => shiftWeek(1)}
              aria-label="Next week"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <Button size="sm" onClick={() => void handleGenerateSummary()} loading={aiLoading}>
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            Generate summary
          </Button>
        </div>
      </div>

      {aiNotice && (
        <div
          role="status"
          className="rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-xs leading-5 text-foreground"
        >
          {aiNotice}
        </div>
      )}

      {aiSummary && (
        <Card className="border-accent/30 bg-accent-soft/40 p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Weekly reflection</h2>
            <Badge tone="accent">Summary</Badge>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-6 text-foreground">{aiSummary}</div>
        </Card>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <Card key={idx} className="p-5">
                <Skeleton className="h-6 w-16" />
                <Skeleton className="mt-2 h-4 w-24" />
              </Card>
            ))}
          </div>
          <Card className="p-5">
            <Skeleton className="h-24 w-full" />
          </Card>
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void reload()} />
      ) : !facts ? (
        <Card>
          <EmptyState title="No review data available" />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-secondary">
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                Completed this week
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
                {facts.completedCount}
              </p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-secondary">
                <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
                Currently pending
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
                {facts.pendingCount}
              </p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-secondary">
                <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
                Overdue
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
                {facts.overdueCount}
              </p>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold text-foreground">
                Completed ({facts.weekStart} to {facts.weekEnd})
              </h2>
              {facts.completedTasks.length === 0 ? (
                <p className="py-4 text-xs text-secondary">
                  No tasks were completed during this week.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {facts.completedTasks.map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
                        <p className="text-xs text-secondary">
                          Completed {formatDateTimeLabel(task.completedAt, facts.timezone)}
                        </p>
                      </div>
                      <PriorityBadge priority={task.priority} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold text-foreground">
                Open & overdue carryover
              </h2>
              {facts.overdueTasks.length === 0 && facts.pendingTasks.length === 0 ? (
                <p className="py-4 text-xs text-secondary">No pending carryover tasks.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {[...facts.overdueTasks, ...facts.pendingTasks].slice(0, 12).map((task) => (
                    <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {task.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={task.priority} />
                        <DueDateBadge
                          dueDate={task.dueDate}
                          completed={task.completed}
                          timeZone={facts.timezone}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
