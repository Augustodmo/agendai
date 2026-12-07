'use client';

import clsx from 'clsx';
import {
  CalendarDays,
  Copy,
  ExternalLink,
  House,
  LogOut,
  Menu,
  Scissors,
  Settings,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { Logo } from '@/components/logo';
import { useToast } from '@/components/toast';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth';

const NAV = [
  { href: '/painel', label: 'Início', icon: House },
  { href: '/painel/agenda', label: 'Agenda', icon: CalendarDays },
  { href: '/painel/servicos', label: 'Serviços', icon: Scissors },
  { href: '/painel/equipe', label: 'Equipe', icon: Users },
  { href: '/painel/configuracoes', label: 'Configurações', icon: Settings },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { state, logout } = useAuth();
  const toast = useToast();
  if (state.status !== 'authenticated') return null;
  const { user, organization } = state.session;
  const publicPath = `/${organization.slug}`;

  return (
    <div className="flex h-full flex-col bg-ink px-4 py-6 text-white">
      <Logo inverted className="px-2" />

      <nav className="mt-10 flex flex-col gap-1" aria-label="Painel">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === '/painel' ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={clsx(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                active ? 'bg-white/10 font-medium text-white' : 'text-white/65 hover:text-white',
              )}
            >
              <Icon className={clsx('size-4', active && 'text-marker')} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-4">
        <div className="rounded-2xl bg-white/[0.06] p-4">
          <p className="text-xs text-white/60">Sua página de agendamento</p>
          <p className="mt-1 truncate font-mono text-sm text-marker">agendai.dev{publicPath}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(`${window.location.origin}${publicPath}`);
                toast.success('Link copiado. Cole no WhatsApp ou na bio.');
              }}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 text-xs font-medium hover:bg-white/15"
            >
              <Copy className="size-3.5" aria-hidden /> Copiar
            </button>
            <a
              href={publicPath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 text-xs font-medium hover:bg-white/15"
            >
              <ExternalLink className="size-3.5" aria-hidden /> Abrir
            </a>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-white/55">{organization.name}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white"
            aria-label="Sair"
            title="Sair"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (state.status === 'anonymous') {
      router.replace(`/entrar?next=${encodeURIComponent(pathname)}`);
    }
  }, [state.status, router, pathname]);

  if (state.status !== 'authenticated') {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner label="Abrindo sua agenda" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh lg:block">
        <Sidebar />
      </aside>

      <div className="flex items-center justify-between border-b border-rule bg-sheet px-4 py-3 lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="rounded-lg p-2 hover:bg-ink/5"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </button>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label="Fechar menu"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative h-full w-72 animate-rise">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}
