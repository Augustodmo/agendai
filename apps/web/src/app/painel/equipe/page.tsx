'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { type CSSProperties, type FormEvent, useState } from 'react';
import { ColorPicker } from '@/components/color-picker';
import { HoursEditor, summarizeHours } from '@/components/hours-editor';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  PageHeader,
  Spinner,
  Swatch,
  TextField,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/auth';
import { keys, useProfessionals, useServices } from '@/lib/queries';
import type { Professional, Service, WorkingHours } from '@/lib/types';

const DEFAULT_WEEK: WorkingHours[] = [1, 2, 3, 4, 5].flatMap((weekday) => [
  { weekday, startMinute: 540, endMinute: 720 },
  { weekday, startMinute: 780, endMinute: 1080 },
]);

function ProfessionalForm({
  professional,
  services,
  onDone,
}: {
  professional?: Professional;
  services: Service[];
  onDone: () => void;
}) {
  const client = useQueryClient();
  const toast = useToast();
  const [hours, setHours] = useState<WorkingHours[]>(professional?.workingHours ?? DEFAULT_WEEK);
  const [serviceIds, setServiceIds] = useState<string[]>(
    professional?.serviceIds ??
      services.filter((service) => service.active).map((service) => service.id),
  );

  const save = useMutation({
    mutationFn: (body: object) =>
      professional
        ? api(`/professionals/${professional.id}`, { method: 'PATCH', body })
        : api('/professionals', { method: 'POST', body }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.professionals });
      toast.success(professional ? 'Alterações salvas.' : 'Profissional adicionado.');
      onDone();
    },
    onError: toast.error,
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save.mutate({
      name: data.get('name'),
      bio: data.get('bio') || null,
      color: data.get('color'),
      serviceIds,
      workingHours: hours,
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <TextField
        label="Nome"
        name="name"
        defaultValue={professional?.name}
        required
        minLength={2}
      />
      <TextField
        label="Apresentação (opcional)"
        name="bio"
        defaultValue={professional?.bio ?? ''}
        placeholder="Especialista em degradê"
        maxLength={300}
      />
      <ColorPicker name="color" defaultValue={professional?.color} />

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Serviços que realiza</legend>
        <div className="flex flex-wrap gap-2">
          {services
            .filter((service) => service.active)
            .map((service) => {
              const checked = serviceIds.includes(service.id);
              return (
                <label
                  key={service.id}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ring-rule has-[:checked]:bg-ink has-[:checked]:text-white has-[:checked]:ring-ink"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() =>
                      setServiceIds(
                        checked
                          ? serviceIds.filter((id) => id !== service.id)
                          : [...serviceIds, service.id],
                      )
                    }
                  />
                  {service.name}
                </label>
              );
            })}
        </div>
      </fieldset>

      <div>
        <p className="mb-2 text-sm font-medium">Horários de atendimento</p>
        <HoursEditor value={hours} onChange={setHours} />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          {professional ? 'Salvar alterações' : 'Adicionar à equipe'}
        </Button>
      </div>
    </form>
  );
}

export default function TeamPage() {
  const professionals = useProfessionals();
  const services = useServices();
  const session = useSession();
  const [editing, setEditing] = useState<Professional | 'new' | null>(null);
  const canEdit = session.user.role !== 'staff';

  if (!professionals.data || !services.data) return <Spinner />;
  const serviceName = new Map(services.data.map((service) => [service.id, service.name]));

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Equipe"
        description="Quem atende, o que faz e em quais horários."
        actions={
          canEdit && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="size-4" aria-hidden /> Adicionar profissional
            </Button>
          )
        }
      />

      {professionals.data.length === 0 ? (
        <EmptyState
          title="Ninguém na equipe ainda"
          description="Adicione quem atende, mesmo que seja só você. Os horários livres da página vêm daqui."
          action={
            canEdit && (
              <Button onClick={() => setEditing('new')}>
                <Plus className="size-4" aria-hidden /> Adicionar profissional
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {professionals.data.map((professional) => (
            <Card key={professional.id} className={professional.active ? 'p-5' : 'p-5 opacity-50'}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="marker flex size-11 items-center justify-center font-display text-lg font-semibold"
                    style={{ '--marker': professional.color } as CSSProperties}
                  >
                    {professional.name.charAt(0)}
                  </span>
                  <div>
                    <p className="font-display text-lg font-semibold">{professional.name}</p>
                    {professional.bio && <p className="text-sm text-muted">{professional.bio}</p>}
                  </div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing(professional)}
                    className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink"
                    aria-label={`Editar ${professional.name}`}
                  >
                    <Pencil className="size-4" />
                  </button>
                )}
              </div>
              <p className="mt-4 font-mono text-xs leading-relaxed text-muted">
                {summarizeHours(professional.workingHours)}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {professional.serviceIds.map((id) => (
                  <span
                    key={id}
                    className="flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-xs"
                  >
                    <Swatch color={professional.color} className="h-2 w-3" />
                    {serviceName.get(id)}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Adicionar profissional' : 'Editar profissional'}
      >
        {editing !== null && (
          <ProfessionalForm
            professional={editing === 'new' ? undefined : editing}
            services={services.data}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </div>
  );
}
