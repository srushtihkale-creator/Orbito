import type { Metadata } from 'next';
import { FocusWorkspace } from '@/components/focus/focus-workspace';

export const metadata: Metadata = {
  title: 'Focus Timer · Orbito',
};

export default function FocusPage() {
  return <FocusWorkspace />;
}
