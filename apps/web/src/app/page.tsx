import { ArrowRight, BellRing, CalendarCheck2, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { HeroAgenda } from '@/components/hero-agenda';
import { Logo } from '@/components/logo';

const STEPS = [
  {
    title: 'Escolhe o serviço',
    body: 'Com preço e duração à vista, do jeito que você cadastrou.',
  },
  {
    title: 'Escolhe com quem',
    body: 'Ou marca "sem preferência" e o sistema divide entre quem está livre.',
  },
  {
    title: 'Escolhe o horário',
    body: 'Só aparecem horários reais: respeita expediente, folgas e o que já está marcado.',
  },
  {
    title: 'Recebe a confirmação',
    body: 'Por e-mail, com link para remarcar no calendário ou cancelar. E um lembrete na véspera.',
  },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Nunca dois clientes no mesmo horário',
    body: 'Mesmo que duas pessoas cliquem no mesmo horário no mesmo segundo, só uma consegue. A outra vê na hora que o horário foi ocupado.',
  },
  {
    icon: BellRing,
    title: 'Menos faltas',
    body: 'O lembrete sai sozinho um dia antes. E o cliente cancela pelo link, liberando o horário para outra pessoa.',
  },
  {
    icon: CalendarCheck2,
    title: 'A semana inteira numa tela',
    body: 'Agenda por profissional, ocupação da semana, faturamento previsto e taxa de faltas dos últimos 30 dias.',
  },
];

export default function LandingPage() {
  return (
    <div className="overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <Link
            href="/navalha"
            className="hidden rounded-lg px-3 py-2 text-muted hover:text-ink sm:inline"
          >
            Ver exemplo
          </Link>
          <Link href="/entrar" className="rounded-lg px-3 py-2 font-medium hover:bg-ink/5">
            Entrar
          </Link>
          <Link
            href="/criar-conta"
            className="rounded-xl bg-ink px-4 py-2 font-medium text-white hover:bg-ink-soft"
          >
            Criar conta
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div>
            <h1 className="font-display text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-6xl">
              A agenda do seu negócio,{' '}
              <span className="marker-text animate-swipe [animation-delay:200ms]">preenchida</span>{' '}
              pelos seus clientes.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              Mande um link no WhatsApp ou coloque na bio. O cliente escolhe serviço, profissional e
              horário, e o agendamento aparece marcado na sua agenda. Sem ligação, sem horário
              duplicado.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/criar-conta"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-ink px-6 font-medium text-white hover:bg-ink-soft"
              >
                Criar minha agenda
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/navalha"
                className="inline-flex h-12 items-center justify-center rounded-xl px-6 font-medium ring-1 ring-rule hover:ring-ink/30"
              >
                Agendar como cliente
              </Link>
            </div>
            <p className="mt-4 font-mono text-xs text-faint">
              agendai.dev/<span className="text-ink">seu-negocio</span>
            </p>
          </div>

          <HeroAgenda />
        </section>

        <section className="border-y border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="max-w-xl font-display text-3xl font-semibold tracking-tight">
              Como o seu cliente marca um horário
            </h2>
            <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="bg-sheet p-6">
                  <span className="marker inline-flex size-8 items-center justify-center font-mono text-sm font-medium">
                    {index + 1}
                  </span>
                  <h3 className="mt-5 font-display text-lg font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-12 px-5 py-24 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight">
              Feito para o balcão de verdade
            </h2>
            <p className="mt-4 text-muted">
              Agendamento por telefone continua existindo: a recepção marca pelo painel e o horário
              some da página pública na hora.
            </p>
          </div>
          <ul className="divide-y divide-rule">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-5 py-6 first:pt-0">
                <Icon className="mt-1 size-6 shrink-0" strokeWidth={1.75} aria-hidden />
                <div>
                  <h3 className="font-display text-xl font-semibold">{title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-ink text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-5 py-16 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl font-display text-2xl font-semibold sm:text-3xl">
              Cadastre seus serviços e horários. Seu link fica pronto em minutos.
            </p>
            <Link
              href="/criar-conta"
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-marker px-6 font-medium text-ink hover:brightness-95"
            >
              Criar conta grátis
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-faint sm:flex-row sm:justify-between">
        <Logo className="text-base" />
        <p>Projeto de portfólio de Augusto Eduardo.</p>
      </footer>
    </div>
  );
}
