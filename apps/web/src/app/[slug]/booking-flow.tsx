'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarPlus, Check, Clock, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, type FormEvent, type ReactNode, useState } from 'react';
import { Button, TextField } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { addDays, duration, longDate, money, time, WEEKDAYS_SHORT, weekdayOf } from '@/lib/format';
import type { PublicBooking, PublicProfile, Slot } from '@/lib/types';

const ANY = 'any';

function Step({
  title,
  summary,
  open,
  onEdit,
  children,
}: {
  title: string;
  summary?: ReactNode;
  open: boolean;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-rule py-6 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <h2
          className={clsx('font-display text-lg font-semibold', !open && !summary && 'text-faint')}
        >
          {title}
        </h2>
        {!open && summary && onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="text-sm font-medium text-muted underline underline-offset-4 hover:text-ink"
          >
            Alterar
          </button>
        )}
      </div>
      {open ? (
        <div className="mt-4">{children}</div>
      ) : (
        summary && <div className="mt-1 text-sm text-muted">{summary}</div>
      )}
    </section>
  );
}

function Confirmation({ booking }: { booking: PublicBooking }) {
  const tz = booking.organization.timezone;
  return (
    <div className="animate-rise text-center">
      <span className="marker mx-auto flex size-14 items-center justify-center">
        <Check className="size-7" strokeWidth={2.5} aria-hidden />
      </span>
      <h2 className="mt-5 font-display text-3xl font-bold tracking-tight">
        <span className="marker-text">Tá marcado!</span>
      </h2>
      <p className="mt-3 text-muted">
        {booking.service.name} com {booking.professional.name}
      </p>
      <p className="mt-1 font-display text-xl font-semibold">
        {longDate(booking.startsAt, tz)}, {time(booking.startsAt, tz)}
      </p>

      <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <a
          href={`/api/public/bookings/${booking.token}/calendar.ics`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-white hover:bg-ink-soft"
        >
          <CalendarPlus className="size-4" aria-hidden /> Adicionar ao calendário
        </a>
        <Link
          href={`/agendamento/${booking.token}`}
          className="inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-medium ring-1 ring-rule hover:ring-ink/30"
        >
          Ver ou cancelar
        </Link>
      </div>
      <p className="mt-6 text-xs text-faint">
        Guarde o link "Ver ou cancelar". Se informou e-mail, ele também chegou por lá.
      </p>
    </div>
  );
}

export function BookingFlow({ profile }: { profile: PublicProfile }) {
  const { organization, services, professionals } = profile;
  const tz = organization.timezone;
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [booking, setBooking] = useState<PublicBooking | null>(null);
  const [error, setError] = useState<string | null>(null);

  const service = services.find((item) => item.id === serviceId);
  const team = professionals.filter((item) => serviceId && item.serviceIds.includes(serviceId));
  const professional = professionals.find((item) => item.id === professionalId);
  const days = Array.from({ length: Math.min(organization.bookingWindowDays, 30) + 1 }, (_, i) =>
    addDays(organization.today, i),
  );

  const availability = useQuery({
    queryKey: ['availability', organization.slug, serviceId, professionalId, date],
    enabled: Boolean(serviceId && professionalId && date),
    queryFn: () =>
      api<{ slots: Slot[] }>(
        `/public/${organization.slug}/availability?serviceId=${serviceId}&date=${date}${
          professionalId && professionalId !== ANY ? `&professionalId=${professionalId}` : ''
        }`,
      ),
  });

  const book = useMutation({
    mutationFn: (body: object) =>
      api<PublicBooking>(`/public/${organization.slug}/bookings`, { method: 'POST', body }),
    onSuccess: (result) => {
      setBooking(result);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (cause) => {
      if (cause instanceof ApiError && cause.code === 'slot_unavailable') {
        setSlot(null);
        availability.refetch();
      }
      setError(cause.message);
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slot || !serviceId) return;
    const data = new FormData(event.currentTarget);
    setError(null);
    book.mutate({
      serviceId,
      professionalId: professionalId === ANY ? undefined : professionalId,
      startsAt: slot.startsAt,
      customer: {
        name: data.get('name'),
        phone: data.get('phone'),
        email: data.get('email') || undefined,
      },
      notes: data.get('notes') || undefined,
    });
  }

  const step = !service ? 1 : !professionalId ? 2 : !slot ? 3 : 4;

  return (
    <div className="min-h-dvh">
      <header className="bg-ink px-5 pb-20 pt-10 text-white">
        <div className="mx-auto max-w-xl">
          <p className="font-mono text-xs uppercase tracking-widest text-marker">
            Agendamento online
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
            {organization.name}
          </h1>
          <div className="mt-4 flex flex-col gap-1.5 text-sm text-white/70 sm:flex-row sm:gap-5">
            {organization.address && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden /> {organization.address}
              </span>
            )}
            {organization.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-4" aria-hidden /> {organization.phone}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-12 max-w-xl px-4 pb-16">
        <div className="rounded-3xl border border-rule bg-sheet px-5 shadow-[0_24px_48px_-32px_rgba(23,32,54,0.4)] sm:px-7">
          {booking ? (
            <div className="py-10">
              <Confirmation booking={booking} />
            </div>
          ) : services.length === 0 ? (
            <p className="py-10 text-center text-muted">
              Este negócio ainda não abriu horários para agendamento online.
            </p>
          ) : (
            <>
              <Step
                title="Serviço"
                open={step === 1}
                summary={
                  service &&
                  `${service.name} · ${duration(service.durationMinutes)} · ${money(service.priceCents)}`
                }
                onEdit={() => {
                  setServiceId(null);
                  setProfessionalId(null);
                  setSlot(null);
                }}
              >
                <ul className="flex flex-col gap-2">
                  {services.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setServiceId(item.id)}
                        className="group flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 ring-rule transition hover:ring-ink/40"
                      >
                        <span
                          aria-hidden
                          className="marker h-10 w-1.5 shrink-0"
                          style={{ '--marker': item.color } as CSSProperties}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{item.name}</span>
                          {item.description && (
                            <span className="block text-sm text-muted">{item.description}</span>
                          )}
                          <span className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-faint">
                            <Clock className="size-3" aria-hidden />{' '}
                            {duration(item.durationMinutes)}
                          </span>
                        </span>
                        <span className="font-mono text-sm font-medium">
                          {money(item.priceCents)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Step>

              <Step
                title="Profissional"
                open={step === 2}
                summary={professionalId && (professional?.name ?? 'Sem preferência')}
                onEdit={() => {
                  setProfessionalId(null);
                  setSlot(null);
                }}
              >
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {team.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setProfessionalId(ANY)}
                      className="flex flex-col items-center gap-2 rounded-2xl p-4 ring-1 ring-rule hover:ring-ink/40"
                    >
                      <span className="flex size-12 items-center justify-center rounded-full bg-paper font-display text-lg">
                        ?
                      </span>
                      <span className="text-sm font-medium">Sem preferência</span>
                    </button>
                  )}
                  {team.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setProfessionalId(item.id)}
                      className="flex flex-col items-center gap-2 rounded-2xl p-4 text-center ring-1 ring-rule hover:ring-ink/40"
                    >
                      <span
                        className="marker flex size-12 items-center justify-center font-display text-lg font-semibold"
                        style={{ '--marker': item.color } as CSSProperties}
                      >
                        {item.name.charAt(0)}
                      </span>
                      <span className="text-sm font-medium">{item.name}</span>
                      {item.bio && <span className="text-xs text-muted">{item.bio}</span>}
                    </button>
                  ))}
                </div>
              </Step>

              <Step
                title="Dia e horário"
                open={step === 3}
                summary={slot && `${longDate(slot.startsAt, tz)}, ${time(slot.startsAt, tz)}`}
                onEdit={() => setSlot(null)}
              >
                <div
                  className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2"
                  role="listbox"
                  aria-label="Dia"
                >
                  {days.map((day) => {
                    const selected = day === date;
                    return (
                      <button
                        key={day}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => setDate(day)}
                        className={clsx(
                          'flex w-14 shrink-0 snap-start flex-col items-center rounded-2xl py-2.5 ring-1 transition',
                          selected ? 'bg-ink text-white ring-ink' : 'ring-rule hover:ring-ink/40',
                        )}
                      >
                        <span
                          className={clsx(
                            'font-mono text-[11px] uppercase',
                            selected ? 'text-marker' : 'text-muted',
                          )}
                        >
                          {day === organization.today ? 'Hoje' : WEEKDAYS_SHORT[weekdayOf(day)]}
                        </span>
                        <span className="font-display text-lg font-semibold">
                          {Number(day.slice(8))}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 min-h-24">
                  {!date ? (
                    <p className="text-sm text-muted">
                      Escolha um dia para ver os horários livres.
                    </p>
                  ) : availability.isLoading ? (
                    <p className="text-sm text-muted">Buscando horários…</p>
                  ) : availability.data && availability.data.slots.length > 0 ? (
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                      {availability.data.slots.map((item) => (
                        <button
                          key={item.startsAt}
                          type="button"
                          onClick={() => {
                            setSlot(item);
                            setError(null);
                          }}
                          className="rounded-xl py-2.5 font-mono text-sm ring-1 ring-rule transition hover:bg-marker hover:ring-marker"
                        >
                          {time(item.startsAt, tz)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">
                      Nenhum horário livre neste dia. Tente outro dia
                      {professionalId !== ANY && team.length > 1 ? ' ou outro profissional' : ''}.
                    </p>
                  )}
                </div>
              </Step>

              <Step title="Seus dados" open={step === 4}>
                <form onSubmit={onSubmit} className="flex flex-col gap-4">
                  <TextField label="Nome" name="name" autoComplete="name" required minLength={2} />
                  <TextField
                    label="Celular com DDD"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="(44) 99999-9999"
                    required
                  />
                  <TextField
                    label="E-mail (opcional)"
                    name="email"
                    type="email"
                    autoComplete="email"
                    hint="Para receber a confirmação e um lembrete na véspera."
                  />
                  {error && (
                    <p role="alert" className="rounded-xl bg-marker-pink/25 px-3 py-2 text-sm">
                      {error}
                    </p>
                  )}
                  <Button type="submit" variant="marker" size="lg" loading={book.isPending}>
                    Confirmar agendamento
                  </Button>
                </form>
              </Step>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-faint">
          Agendamento por{' '}
          <Link href="/" className="font-display font-semibold text-muted">
            agendaí
          </Link>
        </p>
      </main>
    </div>
  );
}
