'use client';

import { Activity, Clock } from 'lucide-react';
import type { ToolCallLogDto } from '@/lib/api-client';
import { Badge } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';

export function TracePanel({
  trace,
  loading,
  error,
  onRetry,
}: {
  trace: ToolCallLogDto[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2.5 p-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <ErrorState message={error} onRetry={onRetry} />
      </div>
    );
  }

  if (trace.length === 0) {
    return (
      <EmptyState
        icon={<Activity className="h-5 w-5" aria-hidden="true" />}
        title="No tool calls recorded"
        description="Actual backend tool execution logs for this conversation appear here."
        className="py-8"
      />
    );
  }

  return (
    <ul className="space-y-2.5 p-4">
      {trace.map((entry) => (
        <li key={entry.id} className="rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-foreground">
              #{entry.stepIndex + 1} · {entry.toolName}
            </span>
            <Badge tone={entry.status === 'error' ? 'danger' : 'success'}>{entry.status}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-secondary">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {entry.durationMs} ms
          </p>
          <details className="mt-2 text-[11px]">
            <summary className="cursor-pointer font-medium text-accent hover:underline">
              Inspect payload
            </summary>
            <div className="mt-2 space-y-2">
              <pre className="max-h-32 overflow-auto rounded-sm bg-muted p-2 font-mono text-foreground">
                {JSON.stringify(entry.arguments, null, 2)}
              </pre>
              <pre className="max-h-32 overflow-auto rounded-sm bg-muted p-2 font-mono text-foreground">
                {JSON.stringify(entry.result, null, 2)}
              </pre>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
