'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CalendarClock,
  ClipboardList,
  Flag,
  ListTodo,
  RefreshCw,
} from 'lucide-react';
import { api, ApiClientError, type TaskDto } from '@/lib/api-client';
import { useAsyncData } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { DueDateBadge, PriorityBadge } from '@/components/tasks/task-badges';
import { AssistantMessageContent } from '@/components/chat/assistant-message-content';

function TaskGroup({
  title,
  icon,
  tasks,
  timezone,
  emptyLabel,
}: {
  title: string;
  icon: React.ReactNode;
  tasks: TaskDto[];
  timezone: string;
  emptyLabel: string;
}) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        </div>
        <Badge tone={tasks.length > 0 ? 'accent' : 'neutral'}>{tasks.length}</Badge>
      </div>
      {tasks.length === 0 ? (
        <p className="py-3 text-xs text-secondary">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-border">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1">
              <Link
                href="/tasks"
                className="min-w-0 flex-1 truncate text-sm font-medium text-foreground hover:text-accent"
              >
                {task.title}
              </Link>
              <div className="flex items-center gap-2">
                <PriorityBadge priority={task.priority} />
                <DueDateBadge dueDate={task.dueDate} completed={task.completed} timeZone={timezone} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function DailyPlannerWorkspace() {
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsyncData(
    (signal) => api.ai.dailyPlanner({ includeAi: false, maxItems: 8 }, signal),
    [],
  );

  const handleGeneratePlan = async () => {
    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await api.ai.dailyPlanner({ includeAi: true, maxItems: 8 });
      setAiText(res.recommendation);
      if (!res.recommendation) {
        setAiNotice('No narrative plan was returned.');
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MODEL_UNAVAILABLE') {
        setAiNotice(
          'Guided AI narrative is unavailable because no model provider is configured on this server. The prioritized task groups below are computed directly from your database.',
        );
      } else {
        setAiNotice(err instanceof Error ? err.message : 'Unable to generate plan right now.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const facts = data?.facts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Daily Planner</h1>
          <p className="mt-1 text-sm text-secondary">
            Recommendation-only overview grounded in your overdue, due-today, and high-priority
            tasks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void reload()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => void handleGeneratePlan()} loading={aiLoading}>
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Generate suggested plan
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

      {aiText && (
        <Card className="border-accent/30 bg-accent-soft/40 p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Suggested focus order</h2>
            <Badge tone="accent">Recommendation only</Badge>
          </div>
          <AssistantMessageContent text={aiText} />
        </Card>
      )}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <Card key={idx} className="p-5">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="mt-3 h-10 w-full" />
              <Skeleton className="mt-2 h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void reload()} />
      ) : !facts ? (
        <Card>
          <EmptyState title="No planner data available" />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-xs text-secondary">
            <span>Date: <strong className="font-medium text-foreground">{facts.today}</strong></span>
            <span>·</span>
            <span>Timezone: <strong className="font-medium text-foreground">{facts.timezone}</strong></span>
            <span>·</span>
            <span>Pending tasks: <strong className="font-medium text-foreground">{facts.totalPendingCount}</strong></span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <TaskGroup
              title="Overdue"
              icon={<AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />}
              tasks={facts.overdueTasks}
              timezone={facts.timezone}
              emptyLabel="No overdue tasks."
            />
            <TaskGroup
              title="Due Today"
              icon={<CalendarClock className="h-4 w-4 text-accent" aria-hidden="true" />}
              tasks={facts.dueTodayTasks}
              timezone={facts.timezone}
              emptyLabel="Nothing due today."
            />
            <TaskGroup
              title="High Priority"
              icon={<Flag className="h-4 w-4 text-warning" aria-hidden="true" />}
              tasks={facts.highPriorityTasks}
              timezone={facts.timezone}
              emptyLabel="No other high-priority tasks."
            />
            <TaskGroup
              title="Other Pending"
              icon={<ListTodo className="h-4 w-4 text-secondary" aria-hidden="true" />}
              tasks={facts.otherPendingTasks}
              timezone={facts.timezone}
              emptyLabel="No additional pending tasks."
            />
          </div>
        </>
      )}
    </div>
  );
}
