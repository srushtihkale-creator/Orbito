'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError, type AuthUserDto } from '@/lib/api-client';
import { OrbitMark } from '@/components/layout/orbit-mark';
import { ErrorState } from '@/components/ui/feedback';

interface AuthContextValue {
  user: AuthUserDto;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUser = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.auth.me();
      setUser(result.user);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUser(null);
        router.replace('/login');
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to verify your session.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    api.auth
      .me()
      .then((result) => {
        if (!active) return;
        setUser(result.user);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          setUser(null);
          setLoading(false);
          router.replace('/login');
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to verify your session.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
      router.replace('/login');
      router.refresh();
    }
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
        <div className="flex flex-col items-center gap-3">
          <OrbitMark size={36} />
          <p className="text-sm font-medium text-secondary">Loading your workspace…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md">
          <ErrorState
            title="Could not verify session"
            message={error}
            onRetry={() => void loadUser()}
          />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <AuthContext.Provider value={{ user, refreshUser: loadUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthGuard.');
  }
  return ctx;
}
