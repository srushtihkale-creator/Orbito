import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/feedback';

export function StatCard({
  icon,
  label,
  value,
  sublabel,
  loading = false,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  sublabel?: string;
  loading?: boolean;
}) {
  return (
    <Card className="flex items-center gap-4 px-5 py-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
        {icon}
      </div>
      <div className="min-w-0">
        {loading ? (
          <>
            <Skeleton className="h-6 w-14" />
            <Skeleton className="mt-1.5 h-3.5 w-20" />
          </>
        ) : (
          <>
            <p className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
              {value}
            </p>
            <p className="truncate text-xs font-medium text-secondary">
              {label}
              {sublabel ? ` · ${sublabel}` : ''}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}
