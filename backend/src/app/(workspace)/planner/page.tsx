import type { Metadata } from 'next';
import { DailyPlannerWorkspace } from '@/components/productivity/daily-planner-workspace';

export const metadata: Metadata = {
  title: 'Daily Planner · Orbito',
};

export default function PlannerPage() {
  return <DailyPlannerWorkspace />;
}
