'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { Button, TextField } from '@/components/ui';
import { useAuth } from '@/lib/auth';

function LoginForm() {
  const { login, state } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get('next') ?? '/painel';
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state.status === 'authenticated') router.replace(next);
  }, [state.status, next, router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await login(String(data.get('email')), String(data.get('password')));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <TextField label="E-mail" name="email" type="email" autoComplete="email" required />
      <TextField
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {error && (
        <p role="alert" className="rounded-xl bg-marker-pink/25 px-3 py-2 text-sm">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" loading={loading} className="mt-2">
        Entrar
      </Button>
      <p className="rounded-xl bg-paper px-3 py-2.5 text-xs leading-relaxed text-muted">
        Quer só olhar? Use a conta de demonstração:{' '}
        <span className="font-mono text-ink">demo@agendai.dev</span> /{' '}
        <span className="font-mono text-ink">agendai123</span>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Entrar"
      subtitle="Acesse a agenda do seu negócio."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link href="/criar-conta" className="font-medium text-ink underline underline-offset-4">
            Criar conta
          </Link>
        </>
      }
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
