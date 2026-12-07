<h1 align="center">Agendaí</h1>

<p align="center">
  Agendamento online para barbearias, salões, estúdios e clínicas.<br/>
  O negócio compartilha um link e os clientes marcam horário sozinhos.
</p>

<p align="center">
  <a href="https://github.com/augustodmo/agendai/actions/workflows/ci.yml"><img src="https://github.com/augustodmo/agendai/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white" alt="NestJS" />
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeORM-PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="TypeORM + PostgreSQL" />
  <img src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind" />
</p>

<p align="center">
  <img src="docs/landing.png" alt="Página inicial do Agendaí" width="860" />
</p>

---

É um SaaS completo, de ponta a ponta: API em NestJS, painel e página pública em Next.js, e-mails de confirmação e lembrete, tudo multi-tenant (cada negócio só enxerga os próprios dados).

O design parte de um objeto que todo balcão de barbearia tem: a **agenda de papel**. Os horários marcados aparecem como traços de marca-texto sobre linhas pautadas, e cada profissional tem a sua cor.

## O que dá para fazer

**O dono do negócio**
- cadastra serviços (duração, preço) e a equipe, com expediente por dia da semana, intervalo de almoço e folgas;
- vê a agenda do dia em colunas por profissional, ou a semana inteira;
- marca horários pelo painel (telefone, balcão) e muda o status: confirmado, atendido, faltou, cancelado;
- acompanha a ocupação da semana, o faturamento previsto e a taxa de faltas dos últimos 30 dias;
- dá acesso à recepção, que organiza a agenda mas não altera preços nem configurações.

**O cliente**
- abre o link (`/navalha`), escolhe serviço, profissional (ou "sem preferência") e um horário livre;
- recebe a confirmação por e-mail e um lembrete na véspera;
- adiciona ao calendário (`.ics`) ou cancela pelo próprio link, respeitando a antecedência mínima definida pelo negócio.

<table>
  <tr>
    <td><img src="docs/dashboard.png" alt="Painel com os números da semana" /></td>
    <td><img src="docs/agenda.png" alt="Agenda do dia por profissional" /></td>
  </tr>
  <tr>
    <td><img src="docs/equipe.png" alt="Edição de expediente do profissional" /></td>
    <td><img src="docs/email.png" alt="E-mail de confirmação" /></td>
  </tr>
</table>

<p align="center">
  <img src="docs/mobile.png" alt="Fluxo de agendamento no celular" width="760" />
</p>

## Decisões técnicas

### Nunca dois clientes no mesmo horário

Checar a disponibilidade antes de salvar não basta: duas pessoas podem ver o mesmo horário livre e confirmar no mesmo segundo. A garantia fica no banco, com uma **exclusion constraint** do PostgreSQL:

```sql
constraint appointments_no_overlap exclude using gist (
  professional_id with =,
  tstzrange(starts_at, ends_at, '[)') with &&
) where (status in ('scheduled', 'confirmed'))
```

Dois agendamentos ativos do mesmo profissional não podem ter intervalos que se cruzam. O `'[)'` permite que um termine exatamente quando o próximo começa. A API transforma a violação (`23P01`) em um `409 slot_unavailable`, e a página pública recarrega os horários. Há um teste que dispara **10 agendamentos simultâneos** para o mesmo horário: um passa e nove recebem 409.

### Horários livres com fuso horário

O cálculo de disponibilidade ([`slots.ts`](apps/api/src/modules/availability/slots.ts)) é uma função pura. Ela recebe o expediente em "horário de parede" (09:00 às 18:00 no fuso do negócio), os compromissos já marcados e as folgas, e devolve instantes UTC. O resultado é o mesmo com o servidor em qualquer fuso. Os testes cobrem horário de verão (America/New_York), intervalo de almoço, antecedência mínima e um horário que termina exatamente quando o próximo começa.

Quando o cliente escolhe "sem preferência", o agendamento vai para o profissional com menos horários no dia.

### Sessão com rotação de refresh token

- O **access token** (JWT, 15 min) fica só na memória do navegador.
- O **refresh token** fica num cookie `httpOnly`, `SameSite=Lax`, restrito a `/api/auth`. O banco guarda apenas o hash SHA-256.
- Cada uso do refresh token gera um novo e revoga o anterior. Se um token já revogado aparecer de novo, alguém está reutilizando um token roubado. Nesse caso a família inteira de tokens é revogada e as duas pontas precisam entrar de novo.
- O front deduplica renovações simultâneas: várias requisições que recebem 401 ao mesmo tempo esperam uma única chamada de refresh.
- Senhas usam Argon2. Um e-mail inexistente e uma senha errada levam o mesmo tempo para responder, o que impede descobrir quais e-mails têm conta.

O Next.js encaminha `/api/*` para a API (rewrite), então o navegador conversa com uma única origem e o cookie funciona sem CORS nem `SameSite=None`.

### Lembretes sem duplicidade

Um cron a cada 5 minutos procura agendamentos nas próximas 24 horas e **reivindica** as linhas com `UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED)` antes de enviar. Com duas instâncias da API rodando o cron, cada cliente recebe um único lembrete. Há teste para esse cenário.

### Permissões e isolamento

Três papéis: `owner`, `admin` e `staff`. Um decorator `@Roles()` restringe as rotas que mudam o catálogo e as configurações. Toda consulta é filtrada pela organização do token, e os testes verificam que um negócio recebe 404 ao tentar acessar o serviço ou o profissional de outro.

## Rodando

### Com Docker

```bash
docker compose up --build
```

| Endereço | O que é |
| --- | --- |
| http://localhost:3000 | Site e painel |
| http://localhost:3000/navalha | Página de agendamento da demo |
| http://localhost:3001/api/docs | Swagger da API |
| http://localhost:8025 | Mailpit: os e-mails enviados aparecem aqui |

Para entrar no painel, use `demo@agendai.dev` com a senha `agendai123`. O seed cria uma barbearia com 3 profissionais, 5 serviços e algumas centenas de agendamentos em volta da semana atual.

### Localmente

Requisitos: Node 22+, pnpm e PostgreSQL. Com `docker compose up postgres mailpit -d` você já tem o banco e o Mailpit.

```bash
cp .env.example .env
pnpm install
pnpm --filter @agendai/api build
pnpm db:migrate && pnpm db:seed
pnpm dev          # API em :3001, web em :3000
```

## Testes

```bash
pnpm test                           # unitários: disponibilidade, fusos, .ics, regras
pnpm test:e2e                       # API contra PostgreSQL real
pnpm --filter @agendai/web test:e2e # Playwright: navegador de verdade, celular e desktop
```

- **Unitários (26):** cálculo de horários (fuso, horário de verão, almoço, antecedência), geração de `.ics` (escape, quebra de linha em 75 bytes), slugs e transições de status.
- **API (24):** rotação e reuso de refresh token, permissões, isolamento entre negócios, agendamento concorrente, folgas, cancelamento, dashboard e lembretes com dois crons simultâneos.
- **Navegador (6):** um cliente agenda pelo celular, o horário some da lista, o dono entra e vê o agendamento; um cliente cancela pelo link; o painel exige login.

## Estrutura

```
apps/
├── api/                        NestJS 12 + TypeORM
│   └── src/
│       ├── database/           entidades, migration em SQL, seed
│       ├── common/             autenticação, erros, datas
│       └── modules/
│           ├── auth/           login, cadastro, refresh token com rotação
│           ├── availability/   cálculo de horários livres (função pura)
│           ├── appointments/   agendamentos do painel e regra de status
│           ├── public/         página pública, cancelamento, .ics
│           ├── notifications/  e-mails e lembretes
│           └── ...             catálogo, organização, dashboard
└── web/                        Next.js 16 + Tailwind 4 + TanStack Query
    └── src/app/
        ├── page.tsx            landing
        ├── [slug]/             página de agendamento do cliente
        ├── agendamento/[token] ver ou cancelar
        └── painel/             início, agenda, serviços, equipe, configurações
```

## Próximos passos

- Lembrete por WhatsApp (a interface de envio já é separada do e-mail).
- Pagamento antecipado do sinal via Pix, integrando com o [Payflow](https://github.com/augustodmo/payflow).
- Lista de espera: avisar quem queria um horário que acabou de ser cancelado.

## Licença

[MIT](./LICENSE) © Augusto Eduardo
