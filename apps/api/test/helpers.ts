import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { addDays, dayIn } from '../src/common/dates.js';
import { TEST_ENV } from './env.js';

Object.assign(process.env, TEST_ENV);

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app, 'http://localhost:3000');
  await app.init();
  return app;
}

export type Client = Awaited<ReturnType<typeof signup>>;

/** Signs up a new business and returns a client authenticated as its owner. */
export async function signup(app: INestApplication, businessName = 'Studio Teste') {
  const http = app.getHttpServer();
  const res = await request(http)
    .post('/api/auth/signup')
    .send({
      name: 'Dona do Negócio',
      businessName,
      email: `${randomUUID()}@exemplo.com`,
      password: 'senha-forte-123',
    })
    .expect(201);

  return withToken(app, res.body.accessToken, res.body.organization);
}

export function withToken(
  app: INestApplication,
  token: string,
  organization: { id: string; slug: string },
) {
  const http = app.getHttpServer();
  const auth = `Bearer ${token}`;
  return {
    organization,
    token,
    get: (url: string) => request(http).get(url).set('Authorization', auth),
    post: (url: string, body: object = {}) =>
      request(http).post(url).set('Authorization', auth).send(body),
    patch: (url: string, body: object = {}) =>
      request(http).patch(url).set('Authorization', auth).send(body),
    del: (url: string) => request(http).delete(url).set('Authorization', auth),
  };
}

/** Same day of the week as today, one week ahead: always inside the booking window. */
export function nextWeek(): string {
  return addDays(dayIn('America/Sao_Paulo'), 7);
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  startMinute: 9 * 60,
  endMinute: 18 * 60,
}));

/** A business with one 60-minute service and two professionals working 09:00-18:00 every day. */
export async function setupBusiness(app: INestApplication) {
  const owner = await signup(app);
  await owner
    .patch('/api/organization', { minNoticeMinutes: 0, slotIntervalMinutes: 30 })
    .expect(200);

  const { body: service } = await owner
    .post('/api/services', { name: 'Corte', durationMinutes: 60, priceCents: 5000 })
    .expect(201);

  const professionals = [];
  for (const name of ['Ana', 'Bia']) {
    const { body } = await owner
      .post('/api/professionals', { name, serviceIds: [service.id], workingHours: EVERY_DAY })
      .expect(201);
    professionals.push(body);
  }

  return {
    owner,
    slug: owner.organization.slug as string,
    service: service as { id: string },
    ana: professionals[0] as { id: string },
    bia: professionals[1] as { id: string },
  };
}

/** Instant of HH:MM on `date` in São Paulo (UTC-3, no DST). */
export function spTime(date: string, hhmm: string): string {
  return new Date(`${date}T${hhmm}:00-03:00`).toISOString();
}

export const customer = (n = 1) => ({
  name: `Cliente ${n}`,
  phone: `(44) 99800-${String(1000 + n).slice(-4)}`,
  email: `cliente${n}@exemplo.com`,
});
