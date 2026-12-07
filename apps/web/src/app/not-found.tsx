import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function NotFound() {
  return (
    <div className="ruled flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo className="mb-8" />
      <h1 className="font-display text-3xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 max-w-sm text-muted">
        Se você recebeu um link de agendamento, confira se ele está completo.
      </p>
      <Link href="/" className="mt-6 rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-white">
        Ir para o início
      </Link>
    </div>
  );
}
