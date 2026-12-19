import {
  endOfDayInTimeZone,
  formatDateInTimeZone,
  startOfDayInTimeZone,
} from '@/lib/dates';
import type { TaskRecord as TaskRow } from '@/lib/types';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import type { CalendarQuery } from '@/validation/calendar.schema';

export interface CalendarResponse {
  timezone: string;
  range: {
    from: string;
    to: string;
  };
  tasks: TaskRow[];
  byDate: Record<string, TaskRow[]>;
}

export function createCalendarService(repo: TaskRepository = taskRepository) {
  return {
    async getTasksInRange(
      userId: string,
      query: CalendarQuery,
      timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata',
    ): Promise<CalendarResponse> {
      const startUtc = startOfDayInTimeZone(query.from, timeZone);
      const endUtc = endOfDayInTimeZone(query.to, timeZone);

      // Tasks with null due dates are excluded by the repository (FR-VIEW-004).
      const rows = await repo.findDueBetween(userId, startUtc, endUtc);
      const byDate: Record<string, TaskRow[]> = {};

      for (const task of rows) {
        if (!task.dueDate) {
          continue;
        }
        const dateKey = formatDateInTimeZone(task.dueDate, timeZone);
        if (!byDate[dateKey]) {
          byDate[dateKey] = [];
        }
        byDate[dateKey].push(task);
      }

      return {
        timezone: timeZone,
        range: { from: query.from, to: query.to },
        tasks: rows,
        byDate,
      };
    },
  };
}

export const calendarService = createCalendarService();
export type CalendarService = ReturnType<typeof createCalendarService>;
