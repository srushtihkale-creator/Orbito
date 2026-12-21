'use client';

import { useState } from 'react';
import { BarChart3, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { api } from '@/lib/api-client';
import { useAsyncData } from '@/lib/hooks';
import {
  DEFAULT_TIMEZONE,
  formatDurationCompact,
  getFirstName,
  getGreeting,
  shiftLocalDateKey,
  toLocalDateKey,
} from '@/lib/format';
import { useAuth } from '@/components/auth/auth-guard';
import { StatCard } from '@/components/dashboard/stat-card';
import { DashboardTasksCard } from '@/components/dashboard/dashboard-tasks-card';
import { FocusTimerWidget } from '@/components/dashboard/focus-timer-widget';
import { UpcomingScheduleCard } from '@/components/dashboard/upcoming-schedule-card';
import { WeeklyOverviewChart } from '@/components/dashboard/weekly-overview-chart';

export function DashboardWorkspace() {
  const { user } = useAuth();
  const [refreshTick, setRefreshTick] = useState(0);

  const todayKey = toLocalDateKey(new Date(), DEFAULT_TIMEZONE);
  const weekAheadKey = shiftLocalDateKey(todayKey, 7);

  const dashboardState = useAsyncData(
    (signal) => api.dashboard.get({ days: 7 }, signal),
    [refreshTick],
  );
  const tasksState = useAsyncData(
    (signal) => api.tasks.list({ status: 'all', sortBy: 'dueDate', sortOrder: 'asc', limit: 50 }, signal),
    [refreshTick],
  );
  const calendarState = useAsyncData(
    (signal) => api.calendar.get({ from: todayKey, to: weekAheadKey }, signal),
    [todayKey, weekAheadKey, refreshTick],
  );
  const focusState = useAsyncData(
    (signal) => api.focusSessions.list({ limit: 50 }, signal),
    [refreshTick],
  );

  const timezone = dashboardState.data?.timezone ?? DEFAULT_TIMEZONE;
  const counts = dashboardState.data?.counts;
  const completionRate =
    counts && counts.total > 0 ? `${Math.round((counts.completed / counts.total) * 100)}%` : '0%';

  const todayLocal = toLocalDateKey(new Date(), timezone);
  const dueTodayTasks = (calendarState.data?.byDate[todayLocal] ?? []).filter((t) => !t.completed);

  const focusTodaySeconds = (focusState.data?.sessions ?? [])
    .filter(
      (session) =>
        session.status === 'COMPLETED' &&
        session.sessionType === 'FOCUS' &&
        toLocalDateKey(session.endedAt ?? session.startedAt, timezone) === todayLocal,
    )
    .reduce((sum, session) => sum + session.durationSeconds, 0);

  const totalFocusSeconds =
    focusTodaySeconds > 0 ? focusTodaySeconds : (focusState.data?.stats.totalFocusSeconds ?? 0);
  const focusSublabel = focusTodaySeconds > 0 ? 'today' : 'total';

  const firstName = getFirstName(user.name);
  const greeting = getGreeting(new Date(), timezone);
  const triggerRefresh = () => setRefreshTick((tick) => tick + 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {firstName ? `${greeting}, ${firstName}` : greeting}
        </h1>
        <p className="mt-1 text-sm text-secondary">
          Here is what is in focus across your tasks and schedule.
        </p>
      </div>

      <section aria-label="Workspace metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
          label="Total tasks"
          value={counts?.total ?? 0}
          sublabel={counts && counts.overdue > 0 ? `${counts.overdue} overdue` : undefined}
          loading={dashboardState.loading}
        />
        <StatCard
          icon={<CalendarClock className="h-5 w-5" aria-hidden="true" />}
          label="Due today"
          value={dueTodayTasks.length}
          loading={calendarState.loading}
        />
        <StatCard
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
          label="Focus time"
          value={formatDurationCompact(totalFocusSeconds)}
          sublabel={focusSublabel}
          loading={focusState.loading}
        />
        <StatCard
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          label="Completion rate"
          value={completionRate}
          sublabel={counts ? `${counts.completed}/${counts.total}` : undefined}
          loading={dashboardState.loading}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DashboardTasksCard
            tasks={tasksState.data?.tasks ?? []}
            loading={tasksState.loading}
            error={tasksState.error?.message ?? null}
            timezone={timezone}
            onRetry={() => void tasksState.reload()}
            onChanged={triggerRefresh}
          />
        </div>
        <div className="lg:col-span-4">
          <FocusTimerWidget onSessionFinished={triggerRefresh} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <UpcomingScheduleCard
            byDate={calendarState.data?.byDate ?? {}}
            loading={calendarState.loading}
            error={calendarState.error?.message ?? null}
            timezone={timezone}
            onRetry={() => void calendarState.reload()}
          />
        </div>
        <div className="lg:col-span-5">
          <WeeklyOverviewChart
            trend={dashboardState.data?.completionTrend ?? []}
            loading={dashboardState.loading}
            error={dashboardState.error?.message ?? null}
            onRetry={() => void dashboardState.reload()}
          />
        </div>
      </div>
    </div>
  );
}
