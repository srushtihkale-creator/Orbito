'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiClientError } from '@/lib/api-client';

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: ApiClientError | null;
  reload: () => Promise<void>;
  setData: (next: T | null | ((prev: T | null) => T | null)) => void;
}

/**
 * Lightweight native fetch hook with abort handling and explicit loading/error states.
 */
export function useAsyncData<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: ReadonlyArray<unknown>,
  enabled = true,
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<ApiClientError | null>(null);
  const fetcherRef = useRef(fetcher);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const execute = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const result = await fetcherRef.current(controller.signal);
      if (!controller.signal.aborted) {
        setData(result);
        setLoading(false);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const normalized =
        err instanceof ApiClientError
          ? err
          : new ApiClientError(
              500,
              'INTERNAL',
              err instanceof Error ? err.message : 'Unable to load data.',
            );
      setError(normalized);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return undefined;
        setLoading(true);
        setError(null);
        return fetcherRef.current(controller.signal);
      })
      .then((result) => {
        if (result === undefined || controller.signal.aborted) return;
        setData(result);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const normalized =
          err instanceof ApiClientError
            ? err
            : new ApiClientError(
                500,
                'INTERNAL',
                err instanceof Error ? err.message : 'Unable to load data.',
              );
        setError(normalized);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  return { data, loading: enabled ? loading : false, error, reload: execute, setData };
}

export interface FocusPreferences {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
}

export const DEFAULT_FOCUS_PREFERENCES: FocusPreferences = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
};

const FOCUS_PREFS_KEY = 'orbito.focus-preferences.v1';

export function readFocusPreferences(): FocusPreferences {
  if (typeof window === 'undefined') return DEFAULT_FOCUS_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(FOCUS_PREFS_KEY);
    if (!raw) return DEFAULT_FOCUS_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<FocusPreferences>;
    const clamp = (value: unknown, fallback: number, min: number, max: number) => {
      const num = Number(value);
      return Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : fallback;
    };
    return {
      focusMinutes: clamp(parsed.focusMinutes, 25, 1, 120),
      shortBreakMinutes: clamp(parsed.shortBreakMinutes, 5, 1, 60),
      longBreakMinutes: clamp(parsed.longBreakMinutes, 15, 1, 60),
    };
  } catch {
    return DEFAULT_FOCUS_PREFERENCES;
  }
}

export function writeFocusPreferences(prefs: FocusPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FOCUS_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}
