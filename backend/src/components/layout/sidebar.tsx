'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarDays,
  CheckSquare,
  ClipboardList,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Timer,
  TrendingUp,
  X,
} from 'lucide-react';
import { OrbitMark } from '@/components/layout/orbit-mark';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/format';

export const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/focus', label: 'Focus Timer', icon: Timer },
  { href: '/planner', label: 'Planner', icon: ClipboardList },
  { href: '/review', label: 'Review', icon: TrendingUp },
  { href: '/assistant', label: 'Assistant', icon: MessageSquare },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const;

function SidebarNavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 text-foreground"
        >
          <OrbitMark size={28} />
          <span className="text-[17px] font-semibold tracking-tight">Orbito</span>
        </Link>
        {onNavigate && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                active
                  ? 'bg-accent-soft text-accent'
                  : 'text-secondary hover:bg-muted hover:text-foreground',
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r bg-accent"
                />
              )}
              <Icon
                className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-accent' : 'text-secondary')}
                aria-hidden="true"
              />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="rounded-lg bg-accent-soft/70 px-3.5 py-3">
          <p className="text-xs font-medium text-foreground">Your tasks. Your focus.</p>
          <p className="mt-0.5 text-[11px] text-secondary">Your orbit.</p>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarNavContent />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-foreground/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col border-r border-border bg-surface shadow-[var(--shadow-elevated)]">
            <SidebarNavContent onNavigate={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
}
