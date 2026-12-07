'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { AppointmentRow } from '@/components/appointment-row';
import { Card, EmptyState, Spinner } from '@/components/ui';
import { useSession } from '@/lib/auth';
import { addDays, greeting, longDate, money, percent, zonedInstant } from '@/lib/format';
import { useAppointments, useDashboard } from '@/lib/queries';

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-mono text-2xl font-medium tracking-tight">{value}</p>
      {detail && <p className="mt-0.5 text-xs text-faint">{detail}</p>}
    </div>
  );
}

export default function DashboardHome() {
  const session = useSession();
  const summary = useDashboard();
  const tz = summary.data?.timezone ?? 'America/Sao_Paulo';
  const day = summary.data?.date;

  const from = day ? zonedInstant(day, '00:00', tz).toISOString() : '';
  const to = day ? zonedInstant(addDays(day, 1), '00:00', tz).toISOString() : '';
  const today = useAppointments(from, to);

  if (summary.isLoading || !summary.data) return <Spinner />;
  const data = summary.data;
  const firstName = session.user.name.split(' ')[0];

  return (
    <div className="mx-auto max-w-5xl">
      <p className="font-mono text-xs uppercase tracking-wide text-faint">
        {longDate(new Date(), tz)}
      </p>
      <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
        {greeting(tz)}, {firstName}.
      </h1>

      <Card className="mt-8 grid grid-cols-2 divide-rule max-lg:[&>*:nth-child(-n+2)]:border-b max-lg:[&>*]:border-rule lg:grid-cols-4 lg:divide-x">
        <Stat
          label="Hoje"
          value={String(data.today.appointments)}
          detail={`${money(data.today.revenueCents)} previstos`}
        />
        <Stat
          label="Faturamento da semana"
          value={money(data.week.revenueCents)}
          detail={`${data.week.appointments} agendamentos`}
        />
        <div className="border-l border-rule px-5 py-4 lg:border-l-0">
          <p className="text-xs text-muted">Ocupação da semana</p>
          <p className="mt-1 font-mono text-2xl font-medium tracking-tight">
            {percent(data.week.occupancy)}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper" aria-hidden>
            <div
              className="marker h-full"
              style={{ width: `${Math.max(3, data.week.occupancy * 100)}%` }}
            />
          </div>
        </div>
        <Stat
          label="Faltas (30 dias)"
          value={percent(data.noShowRate)}
          detail="dos atendimentos encerrados"
        />
      </Card>

      <section className="mt-10">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-xl font-semibold">Agenda de hoje</h2>
          <Link
            href="/painel/agenda"
            className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
          >
            Ver semana <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        {today.isLoading ? (
          <Spinner />
        ) : today.data && today.data.length > 0 ? (
          <Card className="mt-4 px-5">
            <ul className="divide-y divide-rule">
              {today.data.map((appointment) => (
                <AppointmentRow key={appointment.id} appointment={appointment} timezone={tz} />
              ))}
            </ul>
          </Card>
        ) : (
          <div className="mt-4">
            <EmptyState
              title="Nenhum horário marcado hoje"
              description="Quando um cliente agendar pela sua página, o horário aparece aqui. Compartilhe o link que está no menu."
            />
          </div>
        )}
      </section>
    </div>
  );
}
