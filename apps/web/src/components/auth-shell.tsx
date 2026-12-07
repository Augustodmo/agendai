import type { ReactNode } from 'react';
import { Logo } from './logo';

/** Login and signup: a single sheet of ruled paper. */
export function AuthShell({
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
    <div className="ruled flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <Logo className="mb-8 text-2xl" />
      <main className="w-full max-w-sm rounded-3xl border border-rule bg-sheet p-7 shadow-[0_24px_48px_-28px_rgba(23,32,54,0.35)] sm:p-8">
        <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
        <div className="mt-7">{children}</div>
      </main>
      <p className="mt-6 text-sm text-muted">{footer}</p>
    </div>
  );
}
