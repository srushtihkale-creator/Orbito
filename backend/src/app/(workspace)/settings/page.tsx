'use client';

import { useState, type FormEvent } from 'react';
import { LogOut, Save, Timer, UserRound } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-guard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';
import {
  DEFAULT_FOCUS_PREFERENCES,
  readFocusPreferences,
  writeFocusPreferences,
  type FocusPreferences,
} from '@/lib/hooks';
import { getInitials } from '@/lib/format';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const [prefs, setPrefs] = useState<FocusPreferences>(() => readFocusPreferences());
  const [signingOut, setSigningOut] = useState(false);

  const handleSavePrefs = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Math.round(value)));
    const next: FocusPreferences = {
      focusMinutes: clamp(prefs.focusMinutes, 1, 120),
      shortBreakMinutes: clamp(prefs.shortBreakMinutes, 1, 60),
      longBreakMinutes: clamp(prefs.longBreakMinutes, 1, 60),
    };
    setPrefs(next);
    writeFocusPreferences(next);
    notify('Timer preferences saved to this browser.', 'success');
  };

  const handleResetPrefs = () => {
    setPrefs(DEFAULT_FOCUS_PREFERENCES);
    writeFocusPreferences(DEFAULT_FOCUS_PREFERENCES);
    notify('Timer preferences reset to defaults.', 'info');
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-secondary">
          Manage your account session and default focus timer preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <UserRound className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">Account</h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
              {getInitials(user.name, user.email)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
              <p className="truncate text-sm text-secondary">{user.email}</p>
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <p className="mb-3 text-xs text-secondary">
              Your session is protected with a secure HTTP-only cookie and scoped strictly to your
              account.
            </p>
            <Button
              variant="outline"
              onClick={() => void handleSignOut()}
              loading={signingOut}
              className="text-danger hover:bg-danger-soft hover:text-danger"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <Timer className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">Focus Timer Defaults</h2>
          </div>

          <form onSubmit={handleSavePrefs} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Focus (min)" htmlFor="pref-focus">
                <Input
                  id="pref-focus"
                  type="number"
                  min={1}
                  max={120}
                  value={prefs.focusMinutes}
                  onChange={(event) =>
                    setPrefs((prev) => ({ ...prev, focusMinutes: Number(event.target.value) }))
                  }
                />
              </Field>
              <Field label="Short break (min)" htmlFor="pref-short">
                <Input
                  id="pref-short"
                  type="number"
                  min={1}
                  max={60}
                  value={prefs.shortBreakMinutes}
                  onChange={(event) =>
                    setPrefs((prev) => ({
                      ...prev,
                      shortBreakMinutes: Number(event.target.value),
                    }))
                  }
                />
              </Field>
              <Field label="Long break (min)" htmlFor="pref-long">
                <Input
                  id="pref-long"
                  type="number"
                  min={1}
                  max={60}
                  value={prefs.longBreakMinutes}
                  onChange={(event) =>
                    setPrefs((prev) => ({ ...prev, longBreakMinutes: Number(event.target.value) }))
                  }
                />
              </Field>
            </div>
            <p className="text-xs text-secondary">
              Stored locally in this browser. Completed sessions are saved to your account.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save preferences
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleResetPrefs}>
                Reset defaults
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
