'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { Button, TextField } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await signup({
        name: String(data.get('name')),
        businessName: String(data.get('businessName')),
        email: String(data.get('email')),
        password: String(data.get('password')),
      });
      router.replace('/painel/servicos?primeiro-acesso=1');
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.code === 'validation_failed'
          ? 'Confira os campos: a senha precisa de pelo menos 8 caracteres.'
          : cause instanceof Error
            ? cause.message
            : 'Não foi possível criar a conta.',
      );
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Em seguida você cadastra serviços e equipe."
      footer={
        <>
          Já tem conta?{' '}
          <Link href="/entrar" className="font-medium text-ink underline underline-offset-4">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField label="Seu nome" name="name" autoComplete="name" required minLength={2} />
        <TextField
          label="Nome do negócio"
          name="businessName"
          placeholder="Barbearia Navalha"
          hint="Vira o endereço da sua página: agendai.dev/barbearia-navalha"
          required
          minLength={2}
        />
        <TextField label="E-mail" name="email" type="email" autoComplete="email" required />
        <TextField
          label="Senha"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres."
          required
          minLength={8}
        />
        {error && (
          <p role="alert" className="rounded-xl bg-marker-pink/25 px-3 py-2 text-sm">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} className="mt-2">
          Criar conta
        </Button>
      </form>
    </AuthShell>
  );
}
