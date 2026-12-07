/**
 * Demo data: a barbershop with a team, services and a realistic agenda
 * around the current week. Running it again recreates the demo from scratch.
 *
 *   pnpm --filter @agendai/api db:seed
 *   login: demo@agendai.dev / agendai123
 */

import '../load-env.js';
import { randomBytes } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import { addDays, dayIn } from '../common/dates.js';
import { localTime } from '../modules/availability/slots.js';
import { createDataSource } from './data-source.js';
import {
  Appointment,
  type AppointmentStatus,
  Customer,
  Organization,
  Professional,
  Service,
  User,
  WorkingHours,
} from './entities.js';

const SLUG = 'navalha';
const TIMEZONE = 'America/Sao_Paulo';

// Deterministic pseudo-random numbers, so every seed produces the same agenda.
let state = 20_260_927;
function random(): number {
  state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
  return state / 2_147_483_648;
}

const CUSTOMERS = [
  ['Ana Beatriz Costa', '44998120001'],
  ['Carlos Henrique Silva', '44998120002'],
  ['João Pedro Almeida', '44998120003'],
  ['Mariana Ribeiro', '44998120004'],
  ['Gustavo Pereira', '44998120005'],
  ['Felipe Nogueira', '44998120006'],
  ['Thiago Barbosa', '44998120007'],
  ['Leonardo Castro', '44998120008'],
  ['Matheus Rocha', '44998120009'],
  ['Vinícius Teixeira', '44998120010'],
  ['Rodrigo Melo', '44998120011'],
  ['Eduardo Fonseca', '44998120012'],
  ['Pedro Henrique Dias', '44998120013'],
  ['Lucas Gabriel Moura', '44998120014'],
  ['Daniel Cardoso', '44998120015'],
  ['André Luiz Martins', '44998120016'],
] as const;

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const dataSource = await createDataSource(url).initialize();

try {
  await dataSource.transaction(async (manager) => {
    await manager.delete(User, { email: 'demo@agendai.dev' });
    await manager.delete(Organization, { slug: SLUG });

    const organization = await manager.save(
      manager.create(Organization, {
        name: 'Barbearia Navalha',
        slug: SLUG,
        timezone: TIMEZONE,
        phone: '(44) 3025-4410',
        address: 'Av. Brasil, 4120 · Zona 01, Maringá - PR',
        slotIntervalMinutes: 15,
        minNoticeMinutes: 60,
        bookingWindowDays: 30,
        cancellationNoticeHours: 2,
      }),
    );

    await manager.save(
      manager.create(User, {
        organizationId: organization.id,
        name: 'Augusto Eduardo',
        email: 'demo@agendai.dev',
        passwordHash: await hash('agendai123'),
        role: 'owner',
      }),
    );

    const services = await manager.save(
      [
        ['Corte masculino', 'Tesoura e máquina, com lavagem.', 40, 4500, '#FFD84D'],
        ['Barba', 'Toalha quente e navalha.', 30, 3500, '#7BE0B0'],
        ['Corte + barba', 'O combo completo.', 60, 7000, '#9DB4FF'],
        ['Sobrancelha', null, 15, 2000, '#FF9EB5'],
        ['Pigmentação', 'Disfarça falhas na barba ou no cabelo.', 45, 6000, '#FFB37A'],
      ].map(([name, description, durationMinutes, priceCents, color]) =>
        manager.create(Service, {
          organizationId: organization.id,
          name: name as string,
          description: description as string | null,
          durationMinutes: durationMinutes as number,
          priceCents: priceCents as number,
          color: color as string,
        }),
      ),
    );

    // Closed on Sunday and Monday, lunch break on weekdays, short Saturday.
    const week = (lunch: boolean) =>
      [2, 3, 4, 5].flatMap((weekday) =>
        lunch
          ? [
              { weekday, startMinute: 9 * 60, endMinute: 12 * 60 },
              { weekday, startMinute: 13 * 60, endMinute: 19 * 60 },
            ]
          : [{ weekday, startMinute: 10 * 60, endMinute: 20 * 60 }],
      );
    const saturday = { weekday: 6, startMinute: 8 * 60, endMinute: 14 * 60 };

    const team = [
      {
        name: 'Rafael Souza',
        bio: 'Especialista em degradê.',
        color: '#FFD84D',
        hours: [...week(true), saturday],
        offers: [0, 1, 2, 3],
      },
      {
        name: 'Lucas Martins',
        bio: 'Barba é com ele.',
        color: '#7BE0B0',
        hours: [...week(true), saturday],
        offers: [0, 1, 2, 4],
      },
      {
        name: 'Bruno Lima',
        bio: 'Atende até mais tarde.',
        color: '#9DB4FF',
        hours: week(false),
        offers: [0, 2, 3, 4],
      },
    ];

    const professionals: Professional[] = [];
    for (const member of team) {
      professionals.push(
        await manager.save(
          manager.create(Professional, {
            organizationId: organization.id,
            name: member.name,
            bio: member.bio,
            color: member.color,
            services: member.offers.map((index) => services[index] as Service),
            workingHours: member.hours.map((hours) => manager.create(WorkingHours, hours)),
          }),
        ),
      );
    }

    const customers = await manager.save(
      CUSTOMERS.map(([name, phone], index) =>
        manager.create(Customer, {
          organizationId: organization.id,
          name,
          phone: `+55${phone}`,
          email: index % 3 === 0 ? `${name.split(' ')[0]?.toLowerCase()}@exemplo.com` : null,
        }),
      ),
    );

    // Fill about 60% of each professional's hours from 10 days ago to 10 days ahead.
    const today = dayIn(TIMEZONE);
    const now = new Date();
    const appointments: Appointment[] = [];

    for (let offset = -10; offset <= 10; offset++) {
      const day = addDays(today, offset);
      const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();

      team.forEach((member, index) => {
        const professional = professionals[index] as Professional;
        for (const range of member.hours.filter((hours) => hours.weekday === weekday)) {
          let minute = range.startMinute;
          while (minute < range.endMinute) {
            const service = services[
              member.offers[Math.floor(random() * member.offers.length)] as number
            ] as Service;
            if (minute + service.durationMinutes > range.endMinute) break;

            if (random() < 0.6) {
              const startsAt = localTime(day, minute, TIMEZONE);
              const past = startsAt < now;
              const roll = random();
              const status: AppointmentStatus = past
                ? roll < 0.08
                  ? 'no_show'
                  : roll < 0.12
                    ? 'canceled'
                    : 'completed'
                : roll < 0.4
                  ? 'confirmed'
                  : 'scheduled';

              appointments.push(
                manager.create(Appointment, {
                  organizationId: organization.id,
                  professionalId: professional.id,
                  serviceId: service.id,
                  customerId: (customers[Math.floor(random() * customers.length)] as Customer).id,
                  startsAt,
                  endsAt: new Date(startsAt.getTime() + service.durationMinutes * 60_000),
                  status,
                  priceCents: service.priceCents,
                  source: random() < 0.7 ? 'online' : 'dashboard',
                  publicToken: randomBytes(24).toString('base64url'),
                  reminderSentAt: past ? startsAt : null,
                  canceledAt: status === 'canceled' ? startsAt : null,
                }),
              );
              // Next appointment starts on the next quarter hour, like a real agenda.
              minute = Math.ceil((minute + service.durationMinutes) / 15) * 15;
            } else {
              minute += 30;
            }
          }
        }
      });
    }

    await manager.save(appointments, { chunk: 200 });
    console.log(
      `Demo ready: ${services.length} services, ${professionals.length} professionals, ${appointments.length} appointments`,
    );
    console.log('Login: demo@agendai.dev / agendai123 · Public page: /navalha');
  });
} finally {
  await dataSource.destroy();
}
