'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Menu, Search } from 'lucide-react';
import { NotificationsPopover } from '@/components/layout/notifications-popover';
import { ProfileMenu } from '@/components/layout/profile-menu';
import { Button } from '@/components/ui/button';

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/tasks?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/tasks');
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        <form onSubmit={handleSearch} role="search" className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tasks…"
            aria-label="Search tasks"
            className="h-9.5 w-full rounded-md border border-border bg-muted/60 pr-3 pl-9 text-sm text-foreground placeholder:text-secondary/80 transition-colors focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </form>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <NotificationsPopover />
        <ProfileMenu />
      </div>
    </header>
  );
}
