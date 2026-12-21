import type { ReactNode } from 'react';
import Link from 'next/link';
import { OrbitMark } from '@/components/layout/orbit-mark';
import { Card } from '@/components/ui/card';

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link href="/" className="mb-3 flex items-center gap-2.5 text-foreground">
            <OrbitMark size={32} />
            <span className="text-xl font-semibold tracking-tight">Orbito</span>
          </Link>
          <p className="text-xs font-medium text-secondary">Your tasks. Your focus. Your orbit.</p>
        </div>

        <Card className="rounded-xl p-6 sm:p-7">
          <div className="mb-5">
            <h1 className="text-lg font-semibold text-foreground">{title}</h1>
            <p className="mt-1 text-sm text-secondary">{subtitle}</p>
          </div>
          {children}
        </Card>

        <div className="mt-5 text-center text-sm text-secondary">{footer}</div>
      </div>
    </div>
  );
}
