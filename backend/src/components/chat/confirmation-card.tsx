'use client';

import { useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api-client';
import type { PendingActionStatus } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';

type CardStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired' | 'error';

function mapInitialStatus(initialStatus?: PendingActionStatus): CardStatus {
  switch (initialStatus) {
    case 'CONFIRMED':
      return 'confirmed';
    case 'CANCELLED':
      return 'cancelled';
    case 'EXPIRED':
      return 'expired';
    default:
      return 'pending';
  }
}

export function ConfirmationCard({
  confirmationId,
  summary,
  initialStatus,
  onResolved,
}: {
  confirmationId: string;
  summary: string;
  initialStatus?: PendingActionStatus;
  onResolved: (outcome: 'confirmed' | 'cancelled', message: string) => void;
}) {
  const [status, setStatus] = useState<CardStatus>(() => mapInitialStatus(initialStatus));
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(() => {
    if (initialStatus === 'CONFIRMED') return 'This deletion was already confirmed.';
    if (initialStatus === 'CANCELLED') return 'This deletion was cancelled. Nothing was deleted.';
    if (initialStatus === 'EXPIRED') return 'This confirmation expired. Ask again if you still want to delete the task.';
    return null;
  });

  const handleConfirm = async () => {
    setBusy('confirm');
    setFeedback(null);
    try {
      const res = await api.confirmations.confirm(confirmationId);
      setStatus('confirmed');
      const title = res.deletedTask?.title;
      const msg = title ? `Confirmed: deleted “${title}”.` : 'Action confirmed and completed.';
      setFeedback(msg);
      onResolved('confirmed', msg);
    } catch (err) {
      setStatus('error');
      setFeedback(
        err instanceof ApiClientError ? err.message : 'Unable to confirm this action.',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleCancel = async () => {
    setBusy('cancel');
    setFeedback(null);
    try {
      await api.confirmations.cancel(confirmationId);
      setStatus('cancelled');
      const msg = 'Action cancelled. Nothing was deleted.';
      setFeedback(msg);
      onResolved('cancelled', msg);
    } catch (err) {
      setStatus('error');
      setFeedback(
        err instanceof ApiClientError ? err.message : 'Unable to cancel this action.',
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-2.5 rounded-lg border border-warning/40 bg-warning-soft/60 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-foreground">Confirmation required</p>
            <p className="mt-0.5 text-xs text-secondary">{summary}</p>
          </div>
        </div>
        {status === 'confirmed' && <Badge tone="success">Confirmed</Badge>}
        {status === 'cancelled' && <Badge tone="neutral">Cancelled</Badge>}
        {status === 'expired' && <Badge tone="warning">Expired</Badge>}
        {status === 'error' && <Badge tone="danger">Unavailable</Badge>}
      </div>

      {feedback && (
        <p className={`mt-2 text-xs ${status === 'error' ? 'text-danger' : 'text-foreground'}`}>
          {feedback}
        </p>
      )}

      {status === 'pending' && (
        <div className="mt-3 flex items-center gap-2">
          <Button
            size="sm"
            variant="danger"
            loading={busy === 'confirm'}
            disabled={busy !== null}
            onClick={() => void handleConfirm()}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Confirm delete
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={busy === 'cancel'}
            disabled={busy !== null}
            onClick={() => void handleCancel()}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
