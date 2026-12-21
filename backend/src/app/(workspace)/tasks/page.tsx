import { Suspense } from 'react';
import type { Metadata } from 'next';
import { TasksWorkspace } from '@/components/tasks/tasks-workspace';
import { Skeleton } from '@/components/ui/feedback';

export const metadata: Metadata = {
  title: 'Tasks · Orbito',
};

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      }
    >
      <TasksWorkspace />
    </Suspense>
  );
}
