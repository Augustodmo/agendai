'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useToast } from '@/components/toast';
import {
  Button,
  Dialog,
  Field,
  Input,
  Select,
  StatusBadge,
  Swatch,
  Textarea,
  TextField,
} from '@/components/ui';
import { api } from '@/lib/api';
import { duration, longDate, minutesToHHMM, money, phone, time, zonedInstant } from '@/lib/format';
import { keys, useUpdateStatus } from '@/lib/queries';
import type { Appointment, AppointmentStatus, Professional, Service } from '@/lib/types';

const NEXT_STATUSES: Record<AppointmentStatus, { status: AppointmentStatus; label: string }[]> = {
  scheduled: [
    { status: 'confirmed', label: 'Confirmar' },
    { status: 'completed', label: 'Marcar como atendido' },
    { status: 'no_show', label: 'Cliente faltou' },
  ],
  confirmed: [
    { status: 'completed', label: 'Marcar como atendido' },
    { status: 'no_show', label: 'Cliente faltou' },
  ],
  completed: [],
  canceled: [],
  no_show: [],
};

export function AppointmentDetails({
  appointment,
  timezone,
  onClose,
}: {
  appointment: Appointment | null;
  timezone: string;
  onClose: () => void;
}) {
  const update = useUpdateStatus();
  const toast = useToast();

  const change = (status: AppointmentStatus, done: string) =>
    appointment &&
    update.mutate(
      { id: appointment.id, status },
      {
        onSuccess: () => {
          toast.success(done);
          onClose();
        },
        onError: toast.error,
      },
    );

  return (
    <Dialog open={Boolean(appointment)} onClose={onClose} title="Agendamento" side>
      {appointment && (
        <div className="flex flex-col gap-6">
          <div>
            <StatusBadge status={appointment.status} />
            <p className="mt-3 font-display text-2xl font-semibold">{appointment.customer.name}</p>
            <a
              href={`https://wa.me/${appointment.customer.phone.replace('+', '')}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm text-muted hover:text-ink"
            >
              <MessageCircle className="size-4" aria-hidden />
              {phone(appointment.customer.phone)}
            </a>
            {appointment.customer.email && (
              <p className="text-sm text-muted">{appointment.customer.email}</p>
            )}
          </div>

          <dl className="divide-y divide-rule border-y border-rule text-sm">
            {[
              [
                'Quando',
                `${longDate(appointment.startsAt, timezone)}, ${time(appointment.startsAt, timezone)}`,
              ],
              [
                'Serviço',
                `${appointment.service.name} · ${duration(appointment.service.durationMinutes)}`,
              ],
              ['Valor', money(appointment.priceCents)],
              ['Origem', appointment.source === 'online' ? 'Página de agendamento' : 'Painel'],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Profissional</dt>
              <dd className="flex items-center gap-2 font-medium">
                <Swatch color={appointment.professional.color} />
                {appointment.professional.name}
              </dd>
            </div>
          </dl>

          {appointment.notes && (
            <p className="rounded-xl bg-paper p-3 text-sm">
              <span className="text-muted">Observação: </span>
              {appointment.notes}
            </p>
          )}

          <div className="flex flex-col gap-2">
            {NEXT_STATUSES[appointment.status].map(({ status, label }) => (
              <Button
                key={status}
                variant={status === 'confirmed' ? 'primary' : 'secondary'}
                loading={update.isPending && update.variables?.status === status}
                onClick={() =>
                  change(status, `${appointment.customer.name}: ${label.toLowerCase()}.`)
                }
              >
                {label}
              </Button>
            ))}
            {['scheduled', 'confirmed'].includes(appointment.status) && (
              <Button
                variant="danger"
                loading={update.isPending && update.variables?.status === 'canceled'}
                onClick={() => change('canceled', 'Agendamento cancelado. O horário foi liberado.')}
              >
                Cancelar agendamento
              </Button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

export function NewAppointmentDialog({
  open,
  onClose,
  timezone,
  defaultDay,
  services,
  professionals,
}: {
  open: boolean;
  onClose: () => void;
  timezone: string;
  defaultDay: string;
  services: Service[];
  professionals: Professional[];
}) {
  const client = useQueryClient();
  const toast = useToast();
  const [professionalId, setProfessionalId] = useState('');
  const available = professionals.filter((professional) => professional.active);
  const professional = available.find((item) => item.id === professionalId) ?? available[0];
  const offered = services.filter(
    (service) => service.active && professional?.serviceIds.includes(service.id),
  );

  const create = useMutation({
    mutationFn: (body: object) => api<Appointment>('/appointments', { method: 'POST', body }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['appointments'] });
      client.invalidateQueries({ queryKey: keys.dashboard });
      toast.success('Agendamento criado.');
      onClose();
    },
    onError: toast.error,
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    create.mutate({
      professionalId: professional?.id,
      serviceId: data.get('serviceId'),
      startsAt: zonedInstant(
        String(data.get('day')),
        String(data.get('time')),
        timezone,
      ).toISOString(),
      customer: {
        name: data.get('name'),
        phone: data.get('phone'),
        email: data.get('email') || undefined,
      },
      notes: data.get('notes') || undefined,
    });
  }

  return (
    <Dialog open={open} onClose={onClose} title="Novo agendamento">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Profissional" htmlFor="professional">
          <Select
            id="professional"
            value={professional?.id ?? ''}
            onChange={(event) => setProfessionalId(event.target.value)}
          >
            {available.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Serviço" htmlFor="serviceId">
          <Select id="serviceId" name="serviceId" required>
            {offered.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} · {duration(service.durationMinutes)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Dia" htmlFor="day">
          <Input id="day" name="day" type="date" defaultValue={defaultDay} required />
        </Field>
        <Field label="Horário" htmlFor="time">
          <Select id="time" name="time" defaultValue="09:00" required>
            {Array.from({ length: 96 }, (_, i) => minutesToHHMM(i * 15)).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        </Field>
        <TextField label="Nome do cliente" name="name" required minLength={2} />
        <TextField label="Celular" name="phone" placeholder="(44) 99999-9999" required />
        <div className="sm:col-span-2">
          <TextField
            label="E-mail (opcional)"
            name="email"
            type="email"
            hint="Para enviar a confirmação e o lembrete."
          />
        </div>
        <div className="sm:col-span-2">
          <Field label="Observação (opcional)" htmlFor="notes">
            <Textarea id="notes" name="notes" maxLength={300} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={create.isPending} disabled={offered.length === 0}>
            Agendar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
