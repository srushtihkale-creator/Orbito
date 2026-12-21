import { BarChart3 } from 'lucide-react';
import { formatDayShort } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';

export function WeeklyOverviewChart({
  trend,
  loading,
  error,
  onRetry,
}: {
  trend: Array<{ date: string; completedCount: number }>;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const maxValue = Math.max(1, ...trend.map((d) => d.completedCount));
  const totalCompleted = trend.reduce((sum, item) => sum + item.completedCount, 0);

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Weekly Overview</h2>
          {!loading && !error && (
            <p className="mt-0.5 text-xs text-secondary">
              {totalCompleted} {totalCompleted === 1 ? 'task' : 'tasks'} completed in the last 7 days
            </p>
          )}
        </div>
        <BarChart3 className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
      </div>

      {loading ? (
        <div className="flex flex-1 items-end gap-3 pt-4">
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <Skeleton key={idx} className="h-24 flex-1" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} className="py-6" />
      ) : trend.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="No completion history yet"
          description="Complete tasks to populate your 7-day trend."
          className="flex-1 py-6"
        />
      ) : (
        <div
          className="mt-auto flex h-36 items-end justify-between gap-2 pt-3"
          role="img"
          aria-label={`Weekly completion bar chart showing ${totalCompleted} completed tasks across 7 days`}
        >
          {trend.map((point) => {
            const pct = point.completedCount > 0 ? Math.max(14, (point.completedCount / maxValue) * 100) : 6;
            const isPeak = point.completedCount > 0 && point.completedCount === maxValue;
            return (
              <div key={point.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[11px] font-medium text-secondary tabular-nums">
                  {point.completedCount > 0 ? point.completedCount : ''}
                </span>
                <div className="flex w-full flex-1 items-end justify-center">
                  <div
                    title={`${point.date}: ${point.completedCount} completed`}
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[26px] rounded-t-[6px] transition-all duration-200 ${
                      point.completedCount === 0
                        ? 'bg-muted'
                        : isPeak
                          ? 'bg-accent'
                          : 'bg-accent/55'
                    }`}
                  />
                </div>
                <span className="text-[11px] font-medium text-secondary">
                  {formatDayShort(point.date)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
