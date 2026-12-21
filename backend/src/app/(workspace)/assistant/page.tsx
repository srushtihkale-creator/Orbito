import type { Metadata } from 'next';
import { AssistantWorkspace } from '@/components/chat/assistant-workspace';

export const metadata: Metadata = {
  title: 'Assistant · Orbito',
};

export default function AssistantPage() {
  return <AssistantWorkspace />;
}
