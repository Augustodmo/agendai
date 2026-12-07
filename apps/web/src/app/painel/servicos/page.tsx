'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Pencil, Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { ColorPicker } from '@/components/color-picker';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  PageHeader,
  Spinner,
  Swatch,
  Textarea,
  TextField,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/auth';
import { duration, money } from '@/lib/format';
import { keys, useServices } from '@/lib/queries';
import type { Service } from '@/lib/types';

function ServiceForm({ service, onDone }: { service?: Service; onDone: () => void }) {
  const client = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (body: object) =>
      service
        ? api(`/services/${service.id}`, { method: 'PATCH', body })
        : api('/services', { method: 'POST', body }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.services });
      toast.success(service ? 'Serviço atualizado.' : 'Serviço criado.');
      onDone();
    },
    onError: toast.error,
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save.mutate({
      name: data.get('name'),
      description: data.get('description') || null,
      durationMinutes: Number(data.get('durationMinutes')),
      priceCents: Math.round(Number(String(data.get('price')).replace(',', '.')) * 100),
      color: data.get('color'),
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <TextField label="Nome" name="name" defaultValue={service?.name} required minLength={2} />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Duração (min)"
          name="durationMinutes"
          type="number"
          min={5}
          max={600}
          step={5}
          defaultValue={service?.durationMinutes ?? 30}
          required
        />
        <TextField
          label="Preço (R$)"
          name="price"
          inputMode="decimal"
          defaultValue={service ? (service.priceCents / 100).toFixed(2).replace('.', ',') : ''}
          placeholder="45,00"
          pattern="\d+([,.]\d{1,2})?"
          required
        />
      </div>
      <Field label="Descrição (opcional)" htmlFor="description">
        <Textarea
          id="description"
          name="description"
          maxLength={300}
          defaultValue={service?.description ?? ''}
          placeholder="Aparece para o cliente na hora de escolher."
        />
      </Field>
      <ColorPicker name="color" defaultValue={service?.color} />
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          {service ? 'Salvar alterações' : 'Criar serviço'}
        </Button>
      </div>
    </form>
  );
}

function ServicesPage() {
  const services = useServices();
  const session = useSession();
  const firstAccess = useSearchParams().has('primeiro-acesso');
  const client = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const canEdit = session.user.role !== 'staff';

  const toggle = useMutation({
    mutationFn: (service: Service) =>
      api(`/services/${service.id}`, { method: 'PATCH', body: { active: !service.active } }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.services }),
    onError: toast.error,
  });

  if (services.isLoading || !services.data) return <Spinner />;

  return (
    <div className="mx-auto max-w-4xl">
      {firstAccess && (
        <div className="mb-8 rounded-2xl bg-marker/40 p-5">
          <p className="font-display text-lg font-semibold">Sua conta está pronta.</p>
          <p className="mt-1 text-sm">
            Cadastre os serviços que você oferece e depois a equipe, com os horários de cada um.
            Assim a sua página de agendamento já começa a mostrar horários livres.
          </p>
        </div>
      )}

      <PageHeader
        title="Serviços"
        description="O que seus clientes podem agendar, com duração e preço."
        actions={
          canEdit && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="size-4" aria-hidden /> Novo serviço
            </Button>
          )
        }
      />

      {services.data.length === 0 ? (
        <EmptyState
          title="Nenhum serviço ainda"
          description="Comece pelo serviço mais procurado. Você pode ajustar preço e duração quando quiser."
          action={
            canEdit && (
              <Button onClick={() => setEditing('new')}>
                <Plus className="size-4" aria-hidden /> Criar o primeiro serviço
              </Button>
            )
          }
        />
      ) : (
        <Card>
          <ul className="divide-y divide-rule">
            {services.data.map((service) => (
              <li
                key={service.id}
                className={clsx(
                  'flex items-center gap-4 px-5 py-4',
                  !service.active && 'opacity-50',
                )}
              >
                <Swatch color={service.color} className="h-4 w-7" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{service.name}</p>
                  {service.description && (
                    <p className="truncate text-sm text-muted">{service.description}</p>
                  )}
                </div>
                <p className="w-16 text-right font-mono text-sm text-muted">
                  {duration(service.durationMinutes)}
                </p>
                <p className="w-24 text-right font-mono text-sm font-medium">
                  {money(service.priceCents)}
                </p>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggle.mutate(service)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted ring-1 ring-rule hover:text-ink"
                    >
                      {service.active ? 'Pausar' : 'Reativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(service)}
                      className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink"
                      aria-label={`Editar ${service.name}`}
                    >
                      <Pencil className="size-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Novo serviço' : 'Editar serviço'}
      >
        {editing !== null && (
          <ServiceForm
            service={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ServicesPage />
    </Suspense>
  );
}
