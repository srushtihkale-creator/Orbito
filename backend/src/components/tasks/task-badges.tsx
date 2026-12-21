import { CalendarClock } from 'lucide-react';
import { Badge } from '@/components/ui/card';
import { DEFAULT_TIMEZONE, formatDueBadge } from '@/lib/format';
import type { TaskPriority } from '@/lib/types';

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const map: Record<TaskPriority, { label: string; tone: 'danger' | 'warning' | 'neutral' }> = {
    HIGH: { label: 'High', tone: 'danger' },
    MEDIUM: { label: 'Medium', tone: 'warning' },
    LOW: { label: 'Low', tone: 'neutral' },
  };
  const cfg = map[priority];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function DueDateBadge({
  dueDate,
  completed,
  timeZone = DEFAULT_TIMEZONE,
}: {
  dueDate: string | null;
  completed: boolean;
  timeZone?: string;
}) {
  const info = formatDueBadge(dueDate, completed, timeZone);
  if (!info) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
        info.isOverdue ? 'text-danger' : info.isToday ? 'text-accent' : 'text-secondary'
      }`}
    >
      <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {info.label}
    </span>
  );
}
