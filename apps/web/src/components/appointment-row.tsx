'use client';

import clsx from 'clsx';
import { Check, CheckCheck, UserX } from 'lucide-react';
import { useToast } from '@/components/toast';
import { StatusBadge, Swatch } from '@/components/ui';
import { duration, phone, time } from '@/lib/format';
import { useUpdateStatus } from '@/lib/queries';
import type { Appointment, AppointmentStatus } from '@/lib/types';

const ACTIONS: {
  status: AppointmentStatus;
  label: string;
  icon: typeof Check;
  from: AppointmentStatus[];
}[] = [
  { status: 'confirmed', label: 'Confirmar', icon: Check, from: ['scheduled'] },
  { status: 'completed', label: 'Atendido', icon: CheckCheck, from: ['scheduled', 'confirmed'] },
  { status: 'no_show', label: 'Faltou', icon: UserX, from: ['scheduled', 'confirmed'] },
];

/** One line of the day: time, who, what, and the quick actions the front desk needs. */
export function AppointmentRow({
  appointment,
  timezone,
  onOpen,
}: {
  appointment: Appointment;
  timezone: string;
  onOpen?: () => void;
}) {
  const update = useUpdateStatus();
  const toast = useToast();
  const inactive = appointment.status === 'canceled' || appointment.status === 'no_show';

  return (
    <li
      className={clsx('flex flex-wrap items-center gap-x-5 gap-y-2 py-4', inactive && 'opacity-55')}
    >
      <div className="w-14 shrink-0 font-mono text-sm">
        <p className="font-medium">{time(appointment.startsAt, timezone)}</p>
        <p className="text-xs text-faint">{duration(appointment.service.durationMinutes)}</p>
      </div>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className="truncate font-medium">{appointment.customer.name}</p>
        <p className="flex items-center gap-2 truncate text-sm text-muted">
          <Swatch color={appointment.professional.color} />
          {appointment.service.name} com {appointment.professional.name.split(' ')[0]}
          <span className="hidden font-mono text-xs text-faint sm:inline">
            · {phone(appointment.customer.phone)}
          </span>
        </p>
      </button>

      <div className="flex items-center gap-2">
        <StatusBadge status={appointment.status} />
        {ACTIONS.filter((action) => action.from.includes(appointment.status)).map(
          ({ status, label, icon: Icon }) => (
            <button
              key={status}
              type="button"
              title={label}
              aria-label={`${label}: ${appointment.customer.name}`}
              disabled={update.isPending}
              onClick={() =>
                update.mutate(
                  { id: appointment.id, status },
                  {
                    onSuccess: () =>
                      toast.success(`${appointment.customer.name}: ${label.toLowerCase()}.`),
                    onError: toast.error,
                  },
                )
              }
              className="rounded-lg p-2 text-muted ring-1 ring-rule hover:text-ink hover:ring-ink/30 disabled:opacity-50"
            >
              <Icon className="size-4" aria-hidden />
            </button>
          ),
        )}
      </div>
    </li>
  );
}
