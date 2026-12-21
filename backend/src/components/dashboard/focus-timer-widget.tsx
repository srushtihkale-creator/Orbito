'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api-client';
import { readFocusPreferences } from '@/lib/hooks';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { TimerRing } from '@/components/focus/timer-ring';

export function FocusTimerWidget({ onSessionFinished }: { onSessionFinished?: () => void }) {
  const { notify } = useToast();
  const [defaultMinutes] = useState(() => readFocusPreferences().focusMinutes);
  const totalSeconds = defaultMinutes * 60;
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (remaining !== 0 || !running) return;
    const activeId = sessionId;
    window.setTimeout(() => {
      setRunning(false);
      setSessionId(null);
      if (activeId) {
        api.focusSessions
          .finish(activeId, { status: 'COMPLETED' })
          .then(() => {
            notify('Focus session completed and saved.', 'success');
            onSessionFinished?.();
          })
          .catch(() => {
            notify('Session ended, but could not save to history.', 'error');
          });
      }
    }, 0);
  }, [remaining, running, sessionId, notify, onSessionFinished]);

  const handleToggle = async () => {
    if (running) {
      setRunning(false);
      return;
    }

    if (!sessionId) {
      setStarting(true);
      try {
        const res = await api.focusSessions.start({
          sessionType: 'FOCUS',
          durationSeconds: totalSeconds,
        });
        setSessionId(res.session.id);
        setRemaining(remaining === 0 ? totalSeconds : remaining);
        setRunning(true);
      } catch (err) {
        notify(
          err instanceof ApiClientError ? err.message : 'Unable to start focus session.',
          'error',
        );
      } finally {
        setStarting(false);
      }
    } else {
      setRunning(true);
    }
  };

  const handleReset = async () => {
    const activeId = sessionId;
    setRunning(false);
    setSessionId(null);
    setRemaining(totalSeconds);
    if (activeId) {
      try {
        await api.focusSessions.finish(activeId, { status: 'CANCELLED' });
        onSessionFinished?.();
      } catch {
        // Session may already be resolved.
      }
    }
  };

  return (
    <Card className="flex h-full flex-col justify-between p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-foreground">Focus Timer</h2>
        <Link
          href="/focus"
          aria-label="Open full focus timer and settings"
          className="rounded-md p-1.5 text-secondary hover:bg-muted hover:text-foreground"
        >
          <Settings2 className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="my-5 flex flex-col items-center justify-center">
        <TimerRing
          secondsRemaining={remaining}
          totalSeconds={totalSeconds}
          size={172}
          label={running ? 'Focusing' : 'Ready'}
        />
      </div>

      <div className="flex items-center justify-center gap-2">
        <Button onClick={() => void handleToggle()} loading={starting} className="min-w-[136px]">
          {running ? (
            <>
              <Pause className="h-4 w-4" aria-hidden="true" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              {sessionId ? 'Resume' : 'Start Focus'}
            </>
          )}
        </Button>
        {(sessionId || remaining !== totalSeconds) && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => void handleReset()}
            aria-label="Reset focus timer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </Card>
  );
}
