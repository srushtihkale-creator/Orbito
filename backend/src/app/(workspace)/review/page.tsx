import type { Metadata } from 'next';
import { WeeklyReviewWorkspace } from '@/components/productivity/weekly-review-workspace';

export const metadata: Metadata = {
  title: 'Weekly Review · Orbito',
};

export default function ReviewPage() {
  return <WeeklyReviewWorkspace />;
}
