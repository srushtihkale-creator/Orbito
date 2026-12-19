import {
  addDaysToLocalDate,
  endOfDayInTimeZone,
  formatDateInTimeZone,
  getWeekStartLocalDate,
  isOverdue,
  startOfDayInTimeZone,
} from '@/lib/dates';
import { NotFoundError } from '@/lib/errors';
import type { TaskRecord as TaskRow } from '@/lib/types';
import { taskRepository, type TaskRepository } from '@/repositories/task.repository';
import { subtaskService as defaultSubtaskService, type SubtaskService } from '@/services/subtask.service';
import type { SaveBreakdownInput } from '@/validation/ai-productivity.schema';

export interface DailyPlannerData {
  timezone: string;
  today: string;
  generatedAt: string;
  overdueTasks: TaskRow[];
  dueTodayTasks: TaskRow[];
  highPriorityTasks: TaskRow[];
  otherPendingTasks: TaskRow[];
  totalPendingCount: number;
}

export interface WeeklyReviewData {
  timezone: string;
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  completedCount: number;
  completedTasks: TaskRow[];
  pendingCount: number;
  overdueCount: number;
  overdueTasks: TaskRow[];
  pendingTasks: TaskRow[];
}

export function createAiProductivityService(
  repo: TaskRepository = taskRepository,
  subtasks: SubtaskService = defaultSubtaskService,
) {
  return {
    /**
     * Builds factual, DB-grounded input for the AI Daily Planner (FR-AIPROD-001, FR-AIPROD-002).
     */
    async buildDailyPlannerData(
      userId: string,
      maxItems = 8,
      timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata',
      now: Date = new Date(),
    ): Promise<DailyPlannerData> {
      const today = formatDateInTimeZone(now, timeZone);
      const pending = await repo.findPending(userId, 200);

      const overdueTasks: TaskRow[] = [];
      const dueTodayTasks: TaskRow[] = [];
      const highPriorityTasks: TaskRow[] = [];
      const otherPendingTasks: TaskRow[] = [];

      for (const task of pending) {
        if (isOverdue(task.dueDate, task.completed, now)) {
          overdueTasks.push(task);
        } else if (task.dueDate && formatDateInTimeZone(task.dueDate, timeZone) === today) {
          dueTodayTasks.push(task);
        } else if (task.priority === 'HIGH') {
          highPriorityTasks.push(task);
        } else {
          otherPendingTasks.push(task);
        }
      }

      return {
        timezone: timeZone,
        today,
        generatedAt: now.toISOString(),
        overdueTasks: overdueTasks.slice(0, maxItems),
        dueTodayTasks: dueTodayTasks.slice(0, maxItems),
        highPriorityTasks: highPriorityTasks.slice(0, maxItems),
        otherPendingTasks: otherPendingTasks.slice(0, maxItems),
        totalPendingCount: pending.length,
      };
    },

    /**
     * Builds factual, week-bounded data using `completed_at` for AI Weekly Review (FR-AIPROD-006).
     */
    async buildWeeklyReviewData(
      userId: string,
      weekStartInput?: string,
      timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata',
      now: Date = new Date(),
    ): Promise<WeeklyReviewData> {
      const today = formatDateInTimeZone(now, timeZone);
      const weekStart = weekStartInput ?? getWeekStartLocalDate(today);
      const weekEnd = addDaysToLocalDate(weekStart, 6);

      const startUtc = startOfDayInTimeZone(weekStart, timeZone);
      const endUtc = endOfDayInTimeZone(weekEnd, timeZone);

      const [completedTasks, pendingAll] = await Promise.all([
        repo.findCompletedBetween(userId, startUtc, endUtc),
        repo.findPending(userId, 200),
      ]);

      const overdueTasks = pendingAll.filter((task) => isOverdue(task.dueDate, task.completed, now));
      const pendingTasks = pendingAll.filter((task) => !isOverdue(task.dueDate, task.completed, now));

      return {
        timezone: timeZone,
        weekStart,
        weekEnd,
        generatedAt: now.toISOString(),
        completedCount: completedTasks.length,
        completedTasks,
        pendingCount: pendingAll.length,
        overdueCount: overdueTasks.length,
        overdueTasks,
        pendingTasks,
      };
    },

    async getTaskForBreakdown(
      userId: string,
      parentTaskId: string,
    ): Promise<{ task: TaskRow; existingSubtasks: TaskRow[] }> {
      const task = await repo.findById(userId, parentTaskId);
      if (!task) {
        throw new NotFoundError('Task not found.');
      }
      const existingSubtasks = await subtasks.listByParent(userId, parentTaskId);
      return { task, existingSubtasks };
    },

    /**
     * Persists user-reviewed breakdown subtasks through the same SubtaskService (FR-AIPROD-004).
     */
    async saveBreakdownSubtasks(
      userId: string,
      parentTaskId: string,
      input: SaveBreakdownInput,
    ): Promise<TaskRow[]> {
      const created: TaskRow[] = [];
      for (const item of input.subtasks) {
        const row = await subtasks.create(userId, parentTaskId, item);
        created.push(row);
      }
      return created;
    },
  };
}

export const aiProductivityService = createAiProductivityService();
export type AiProductivityService = ReturnType<typeof createAiProductivityService>;
