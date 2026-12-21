'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, Wrench } from 'lucide-react';
import { extractPendingConfirmation, type ChatToolEvent } from '@/lib/chat-stream';
import { Badge } from '@/components/ui/card';
import { ConfirmationCard } from '@/components/chat/confirmation-card';

export function ToolCallCard({
  tool,
  onConfirmationResolved,
}: {
  tool: ChatToolEvent;
  onConfirmationResolved: (outcome: 'confirmed' | 'cancelled', message: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const confirmation = extractPendingConfirmation(tool.result);

  return (
    <div className="mt-2 rounded-md border border-border bg-surface p-2.5">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate font-mono text-xs font-medium text-foreground">
            {tool.toolName}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge
            tone={
              tool.status === 'success'
                ? 'success'
                : tool.status === 'error'
                  ? 'danger'
                  : 'accent'
            }
          >
            {tool.status === 'running' ? 'Running' : tool.status === 'error' ? 'Error' : 'OK'}
          </Badge>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="mt-2.5 space-y-2 border-t border-border pt-2.5 text-[11px]">
          <div>
            <p className="mb-1 font-medium text-secondary">Arguments</p>
            <pre className="max-h-40 overflow-auto rounded-sm bg-muted p-2 font-mono text-foreground">
              {JSON.stringify(tool.args ?? {}, null, 2)}
            </pre>
          </div>
          {tool.errorText ? (
            <p className="text-danger">{tool.errorText}</p>
          ) : tool.result !== undefined ? (
            <div>
              <p className="mb-1 font-medium text-secondary">Result</p>
              <pre className="max-h-48 overflow-auto rounded-sm bg-muted p-2 font-mono text-foreground">
                {JSON.stringify(tool.result, null, 2)}
              </pre>
            </div>
          ) : null}
        </div>
      )}

      {confirmation && (
        <ConfirmationCard
          confirmationId={confirmation.confirmationId}
          summary={confirmation.summary}
          initialStatus={tool.confirmationStatus}
          onResolved={onConfirmationResolved}
        />
      )}
    </div>
  );
}
