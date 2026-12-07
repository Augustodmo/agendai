'use client';

import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { type CSSProperties, useMemo, useState } from 'react';
import { AppointmentDetails, NewAppointmentDialog } from '@/components/appointment-dialogs';
import { Button, PageHeader, Spinner } from '@/components/ui';
import { appointmentsOnDay, type GridColumn, TimeGrid } from '@/components/week-grid';
import {
  addDays,
  dayOf,
  longDate,
  shortDate,
  startOfWeek,
  WEEKDAYS_SHORT,
  weekdayOf,
  zonedInstant,
} from '@/lib/format';
import { useAppointments, useOrganization, useProfessionals, useServices } from '@/lib/queries';
import type { Appointment } from '@/lib/types';

type View = 'day' | 'week';

export default function AgendaPage() {
  const organization = useOrganization();
  const professionals = useProfessionals();
  const services = useServices();
  const tz = organization.data?.timezone ?? 'America/Sao_Paulo';
  const today = dayOf(new Date(), tz);

  const [view, setView] = useState<View>('day');
  const [day, setDay] = useState(today);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [creating, setCreating] = useState(false);

  const rangeStart = view === 'day' ? day : startOfWeek(day);
  const rangeDays = view === 'day' ? 1 : 7;
  const from = zonedInstant(rangeStart, '00:00', tz).toISOString();
  const to = zonedInstant(addDays(rangeStart, rangeDays), '00:00', tz).toISOString();
  const appointments = useAppointments(from, to);

  // Only the hours the team actually works, with a little margin.
  const [firstHour, lastHour] = useMemo(() => {
    const hours = (professionals.data ?? []).flatMap((professional) => professional.workingHours);
    if (hours.length === 0) return [8, 20];
    const first = Math.min(...hours.map((range) => range.startMinute));
    const last = Math.max(...hours.map((range) => range.endMinute));
    return [Math.max(0, Math.floor(first / 60) - 1), Math.min(24, Math.ceil(last / 60) + 1)];
  }, [professionals.data]);

  if (!organization.data || !professionals.data || !services.data) return <Spinner />;

  const team = professionals.data.filter(
    (professional) => professional.active && !hidden.has(professional.id),
  );
  const visible = (appointments.data ?? []).filter(
    (appointment) => !hidden.has(appointment.professional.id),
  );

  const columns: GridColumn[] =
    view === 'day'
      ? team.map((professional) => ({
          key: professional.id,
          showNow: day === today,
          appointments: visible.filter((item) => item.professional.id === professional.id),
          header: (
            <span className="flex items-center justify-center gap-2 font-display font-semibold">
              <span
                aria-hidden
                className="marker h-3 w-5"
                style={{ '--marker': professional.color } as CSSProperties}
              />
              {professional.name}
            </span>
          ),
        }))
      : Array.from({ length: 7 }, (_, i) => addDays(rangeStart, i)).map((date) => ({
          key: date,
          highlighted: date === today,
          showNow: date === today,
          appointments: appointmentsOnDay(visible, date, tz),
          header: (
            <button
              type="button"
              onClick={() => {
                setDay(date);
                setView('day');
              }}
              className="w-full"
            >
              <span className="block font-mono text-[11px] uppercase text-muted">
                {WEEKDAYS_SHORT[weekdayOf(date)]}
              </span>
              <span
                className={clsx(
                  'mx-auto mt-0.5 inline-flex size-8 items-center justify-center rounded-full font-display text-lg font-semibold',
                  date === today && 'bg-ink text-white',
                )}
              >
                {Number(date.slice(8))}
              </span>
            </button>
          ),
        }));

  const step = view === 'day' ? 1 : 7;
  const noon = (date: string) => zonedInstant(date, '12:00', tz);
  const title =
    view === 'day'
      ? `${longDate(noon(day), tz)}${day === today ? ' · hoje' : ''}`
      : `${shortDate(noon(rangeStart), tz)} a ${shortDate(noon(addDays(rangeStart, 6)), tz)}`;

  return (
    <div>
      <PageHeader
        title="Agenda"
        description={title}
        actions={
          <>
            <fieldset className="flex rounded-xl bg-paper p-1 ring-1 ring-rule">
              <legend className="sr-only">Visualização</legend>
              {(['day', 'week'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className={clsx(
                    'rounded-lg px-3 py-1.5 text-sm font-medium transition',
                    view === option ? 'bg-sheet shadow-sm' : 'text-muted hover:text-ink',
                  )}
                >
                  {option === 'day' ? 'Dia' : 'Semana'}
                </button>
              ))}
            </fieldset>
            <div className="flex items-center rounded-xl ring-1 ring-rule">
              <button
                type="button"
                className="rounded-l-xl p-2.5 hover:bg-ink/5"
                aria-label={view === 'day' ? 'Dia anterior' : 'Semana anterior'}
                onClick={() => setDay(addDays(day, -step))}
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                className="border-x border-rule px-3 py-2 text-sm font-medium hover:bg-ink/5"
                onClick={() => setDay(today)}
              >
                Hoje
              </button>
              <button
                type="button"
                className="rounded-r-xl p-2.5 hover:bg-ink/5"
                aria-label={view === 'day' ? 'Próximo dia' : 'Próxima semana'}
                onClick={() => setDay(addDays(day, step))}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden /> Novo agendamento
            </Button>
          </>
        }
      />

      <fieldset className="mb-4 flex flex-wrap gap-2">
        <legend className="sr-only">Filtrar por profissional</legend>
        {professionals.data
          .filter((professional) => professional.active)
          .map((professional) => {
            const on = !hidden.has(professional.id);
            return (
              <button
                key={professional.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  const next = new Set(hidden);
                  if (on) next.add(professional.id);
                  else next.delete(professional.id);
                  setHidden(next);
                }}
                className={clsx(
                  'inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm ring-1 transition',
                  on ? 'bg-sheet ring-rule' : 'text-faint ring-transparent',
                )}
              >
                <span
                  aria-hidden
                  className={clsx('marker h-3 w-5', !on && 'opacity-30')}
                  style={{ '--marker': professional.color } as CSSProperties}
                />
                {professional.name}
              </button>
            );
          })}
      </fieldset>

      {appointments.isLoading ? (
        <Spinner />
      ) : columns.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">Selecione ao menos um profissional.</p>
      ) : (
        <TimeGrid
          columns={columns}
          timezone={tz}
          firstHour={firstHour}
          lastHour={lastHour}
          onSelect={setSelected}
          minColumnWidth={view === 'day' ? 180 : 110}
        />
      )}

      <AppointmentDetails appointment={selected} timezone={tz} onClose={() => setSelected(null)} />
      <NewAppointmentDialog
        open={creating}
        onClose={() => setCreating(false)}
        timezone={tz}
        defaultDay={day}
        services={services.data}
        professionals={professionals.data}
      />
    </div>
  );
}
