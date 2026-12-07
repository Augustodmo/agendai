'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { Logo } from '@/components/logo';
import { Button, Card, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { duration, longDate, money, time } from '@/lib/format';
import type { PublicBooking } from '@/lib/types';

export default function ManageBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const booking = useQuery({
    queryKey: ['booking', token],
    queryFn: () => api<PublicBooking>(`/public/bookings/${token}`),
  });

  const cancel = useMutation({
    mutationFn: () => api<PublicBooking>(`/public/bookings/${token}/cancel`, { method: 'POST' }),
    onSuccess: (data) => client.setQueryData(['booking', token], data),
  });

  return (
    <div className="ruled flex min-h-dvh flex-col items-center px-4 py-12">
      <Logo className="mb-8" />
      {booking.isLoading ? (
        <Spinner />
      ) : !booking.data ? (
        <Card className="max-w-md p-8 text-center">
          <p className="font-display text-xl font-semibold">Agendamento não encontrado</p>
          <p className="mt-2 text-sm text-muted">
            Confira se o link está completo, do jeito que chegou para você.
          </p>
        </Card>
      ) : (
        <Card className="w-full max-w-md p-7">
          {(() => {
            const data = booking.data;
            const tz = data.organization.timezone;
            return (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-muted">{data.organization.name}</p>
                    <h1 className="mt-1 font-display text-2xl font-semibold">
                      {data.service.name}
                    </h1>
                  </div>
                  <StatusBadge status={data.status} />
                </div>

                <dl className="mt-6 divide-y divide-rule border-y border-rule text-sm">
                  {[
                    ['Quando', `${longDate(data.startsAt, tz)}, ${time(data.startsAt, tz)}`],
                    ['Duração', duration(data.service.durationMinutes)],
                    ['Com', data.professional.name],
                    ['Valor', money(data.priceCents)],
                    ...(data.organization.address ? [['Onde', data.organization.address]] : []),
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 py-3">
                      <dt className="text-muted">{label}</dt>
                      <dd className="text-right font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>

                {data.status === 'canceled' ? (
                  <div className="mt-6 text-center">
                    <p className="text-sm text-muted">Este agendamento foi cancelado.</p>
                    <Link
                      href={`/${data.organization.slug}`}
                      className="mt-4 inline-flex h-11 items-center rounded-xl bg-ink px-5 text-sm font-medium text-white"
                    >
                      Agendar outro horário
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 flex flex-col gap-2">
                    <a
                      href={`/api/public/bookings/${token}/calendar.ics`}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl ring-1 ring-rule text-sm font-medium hover:ring-ink/30"
                    >
                      <CalendarPlus className="size-4" aria-hidden /> Adicionar ao calendário
                    </a>
                    {data.canCancel ? (
                      confirming ? (
                        <div className="rounded-xl bg-marker-pink/20 p-4">
                          <p className="text-sm font-medium">Cancelar este horário?</p>
                          <p className="mt-1 text-xs text-muted">
                            O horário fica livre para outra pessoa.
                          </p>
                          <div className="mt-3 flex gap-2">
                            <Button
                              variant="danger"
                              size="sm"
                              loading={cancel.isPending}
                              onClick={() => cancel.mutate()}
                            >
                              Sim, cancelar
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                              Manter
                            </Button>
                          </div>
                          {cancel.error && (
                            <p className="mt-2 text-xs text-danger">{cancel.error.message}</p>
                          )}
                        </div>
                      ) : (
                        <Button variant="danger" onClick={() => setConfirming(true)}>
                          Cancelar agendamento
                        </Button>
                      )
                    ) : (
                      ['scheduled', 'confirmed'].includes(data.status) && (
                        <p className="text-center text-xs text-muted">
                          O cancelamento online já não está disponível. Fale com o estabelecimento
                          {data.organization.phone ? ` pelo ${data.organization.phone}` : ''}.
                        </p>
                      )
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </Card>
      )}
    </div>
  );
}
