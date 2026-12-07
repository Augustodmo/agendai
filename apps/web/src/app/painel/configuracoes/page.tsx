'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useToast } from '@/components/toast';
import { Button, Card, Field, PageHeader, Select, Spinner, TextField } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useSession } from '@/lib/auth';
import { keys, useMembers, useOrganization } from '@/lib/queries';
import type { Organization, Role } from '@/lib/types';

const TIMEZONES = [
  ['America/Sao_Paulo', 'Brasília (SP, RJ, MG, PR, SC, RS, GO, DF, BA, NE)'],
  ['America/Manaus', 'Amazonas, Roraima, Rondônia, MT, MS (−1h)'],
  ['America/Rio_Branco', 'Acre (−2h)'],
  ['America/Noronha', 'Fernando de Noronha (+1h)'],
];

const ROLE_LABEL: Record<Role, string> = {
  owner: 'Dono',
  admin: 'Administrador',
  staff: 'Recepção',
};

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-6 border-t border-rule py-8 first:border-t-0 first:pt-0 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

function BusinessForm({ organization }: { organization: Organization }) {
  const client = useQueryClient();
  const toast = useToast();
  const { refresh } = useAuth();
  const [slug, setSlug] = useState(organization.slug);

  const save = useMutation({
    mutationFn: (body: object) => api<Organization>('/organization', { method: 'PATCH', body }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.organization });
      // The slug lives in the session too (sidebar link).
      await refresh();
      toast.success('Configurações salvas.');
    },
    onError: toast.error,
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save.mutate({
      name: data.get('name'),
      slug: data.get('slug'),
      phone: data.get('phone') || null,
      address: data.get('address') || null,
      timezone: data.get('timezone'),
      slotIntervalMinutes: Number(data.get('slotIntervalMinutes')),
      minNoticeMinutes: Number(data.get('minNoticeHours')) * 60,
      bookingWindowDays: Number(data.get('bookingWindowDays')),
      cancellationNoticeHours: Number(data.get('cancellationNoticeHours')),
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8">
      <Section title="Seu negócio" description="Como ele aparece na página de agendamento.">
        <Card className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextField label="Nome" name="name" defaultValue={organization.name} required />
          </div>
          <div className="sm:col-span-2">
            <TextField
              label="Endereço da página"
              name="slug"
              value={slug}
              onChange={(event) =>
                setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
              }
              hint={<span className="font-mono">agendai.dev/{slug || '...'}</span>}
              required
              minLength={3}
              maxLength={48}
            />
          </div>
          <TextField label="Telefone" name="phone" defaultValue={organization.phone ?? ''} />
          <TextField label="Endereço" name="address" defaultValue={organization.address ?? ''} />
        </Card>
      </Section>

      <Section
        title="Regras de agendamento"
        description="Valem para os horários oferecidos na página pública."
      >
        <Card className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Fuso horário" htmlFor="timezone">
              <Select id="timezone" name="timezone" defaultValue={organization.timezone}>
                {TIMEZONES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Mostrar horários a cada" htmlFor="slotIntervalMinutes">
            <Select
              id="slotIntervalMinutes"
              name="slotIntervalMinutes"
              defaultValue={organization.slotIntervalMinutes}
            >
              {[5, 10, 15, 20, 30, 60].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutos
                </option>
              ))}
            </Select>
          </Field>
          <TextField
            label="Antecedência mínima (horas)"
            name="minNoticeHours"
            type="number"
            min={0}
            max={168}
            defaultValue={Math.round(organization.minNoticeMinutes / 60)}
            hint="Ninguém agenda em cima da hora."
          />
          <TextField
            label="Agenda aberta por (dias)"
            name="bookingWindowDays"
            type="number"
            min={1}
            max={365}
            defaultValue={organization.bookingWindowDays}
          />
          <TextField
            label="Cancelamento online até (horas antes)"
            name="cancellationNoticeHours"
            type="number"
            min={0}
            max={168}
            defaultValue={organization.cancellationNoticeHours}
          />
        </Card>
      </Section>

      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending}>
          Salvar configurações
        </Button>
      </div>
    </form>
  );
}

function Members() {
  const session = useSession();
  const members = useMembers(session.user.role !== 'staff');
  const client = useQueryClient();
  const toast = useToast();

  const add = useMutation({
    mutationFn: (body: object) => api('/organization/members', { method: 'POST', body }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.members });
      toast.success('Acesso criado. Passe o e-mail e a senha para a pessoa.');
    },
    onError: toast.error,
  });

  if (session.user.role === 'staff') return null;

  return (
    <Section
      title="Acessos"
      description="Quem pode entrar no painel. A recepção vê e organiza a agenda, mas não muda preços nem horários."
    >
      <div className="flex flex-col gap-4">
        <Card>
          <ul className="divide-y divide-rule">
            {members.data?.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{member.name}</p>
                  <p className="truncate text-sm text-muted">{member.email}</p>
                </div>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs">
                  {ROLE_LABEL[member.role]}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        {session.user.role === 'owner' && (
          <Card className="p-5">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                add.mutate(
                  {
                    name: data.get('name'),
                    email: data.get('email'),
                    password: data.get('password'),
                    role: data.get('role'),
                  },
                  { onSuccess: () => form.reset() },
                );
              }}
              className="grid gap-4 sm:grid-cols-2"
            >
              <TextField label="Nome" name="name" required minLength={2} />
              <TextField label="E-mail" name="email" type="email" required />
              <TextField
                label="Senha inicial"
                name="password"
                type="password"
                required
                minLength={8}
              />
              <Field label="Permissão" htmlFor="role">
                <Select id="role" name="role" defaultValue="staff">
                  <option value="staff">Recepção</option>
                  <option value="admin">Administrador</option>
                </Select>
              </Field>
              <div className="flex justify-end sm:col-span-2">
                <Button type="submit" variant="secondary" loading={add.isPending}>
                  Criar acesso
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </Section>
  );
}

export default function SettingsPage() {
  const organization = useOrganization();
  const session = useSession();
  if (!organization.data) return <Spinner />;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Configurações" />
      {session.user.role === 'staff' ? (
        <p className="text-sm text-muted">
          Só o dono ou um administrador pode mudar as configurações.
        </p>
      ) : (
        <BusinessForm organization={organization.data} />
      )}
      <div className="mt-8">
        <Members />
      </div>
    </div>
  );
}
