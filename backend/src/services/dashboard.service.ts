import {
  addDaysToLocalDate,
  endOfDayInTimeZone,
  formatDateInTimeZone,
  listLocalDatesBetween,
  startOfDayInTimeZone,
} from '@/lib/dates';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import type { DashboardQuery } from '@/validation/dashboard.schema';

export interface CompletionTrendPoint {
  date: string;
  completedCount: number;
}

export interface DashboardSummary {
  timezone: string;
  range: {
    from: string;
    to: string;
  };
  counts: {
    total: number;
    pending: number;
    completed: number;
    overdue: number;
  };
  completionTrend: CompletionTrendPoint[];
}

export function createDashboardService(repo: TaskRepository = taskRepository) {
  return {
    async getSummary(
      userId: string,
      query: Partial<DashboardQuery> = {},
      timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata',
      now: Date = new Date(),
    ): Promise<DashboardSummary> {
      const today = formatDateInTimeZone(now, timeZone);
      const days = query.days ?? 7;
      const to = query.to ?? today;
      const from = query.from ?? addDaysToLocalDate(to, -(days - 1));

      const startUtc = startOfDayInTimeZone(from, timeZone);
      const endUtc = endOfDayInTimeZone(to, timeZone);

      const [counts, completedRows] = await Promise.all([
        repo.countSummary(userId, now),
        repo.findCompletedBetween(userId, startUtc, endUtc),
      ]);

      // Bucket strictly by `completedAt` in APP_TIMEZONE (FR-DASH-002).
      const bucketMap = new Map<string, number>();
      for (const date of listLocalDatesBetween(from, to)) {
        bucketMap.set(date, 0);
      }

      for (const task of completedRows) {
        if (!task.completedAt) {
          continue;
        }
        const dateKey = formatDateInTimeZone(task.completedAt, timeZone);
        if (bucketMap.has(dateKey)) {
          bucketMap.set(dateKey, (bucketMap.get(dateKey) ?? 0) + 1);
        }
      }

      return {
        timezone: timeZone,
        range: { from, to },
        counts,
        completionTrend: Array.from(bucketMap.entries()).map(([date, completedCount]) => ({
          date,
          completedCount,
        })),
      };
    },
  };
}

export const dashboardService = createDashboardService();
export type DashboardService = ReturnType<typeof createDashboardService>;
