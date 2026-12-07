import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MailService } from '../src/modules/notifications/mail.service.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { createTestApp, customer, nextWeek, setupBusiness, spTime } from './helpers.js';

describe('Booking', () => {
  let app: INestApplication;
  let mail: MailService;
  const date = nextWeek();

  beforeAll(async () => {
    app = await createTestApp();
    mail = app.get(MailService);
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('shows the public page with services and team', async () => {
    const { slug, service } = await setupBusiness(app);
    const res = await http().get(`/api/public/${slug}`).expect(200);

    expect(res.body.organization).toMatchObject({ slug, timezone: 'America/Sao_Paulo' });
    expect(res.body.services).toEqual([
      expect.objectContaining({ id: service.id, priceCents: 5000 }),
    ]);
    expect(res.body.professionals.map((p: { name: string }) => p.name)).toEqual(['Ana', 'Bia']);
  });

  it('offers the free times of the day', async () => {
    const { slug, service } = await setupBusiness(app);
    const res = await http()
      .get(`/api/public/${slug}/availability?serviceId=${service.id}&date=${date}`)
      .expect(200);

    // 09:00 to 17:00 every 30 minutes, for a 60-minute service.
    expect(res.body.slots).toHaveLength(17);
    expect(res.body.slots[0]).toMatchObject({ startsAt: spTime(date, '09:00') });
    expect(res.body.slots[0].professionalIds).toHaveLength(2);
    expect(res.body.slots.at(-1).startsAt).toBe(spTime(date, '17:00'));
  });

  it('books, e-mails the customer and removes the time from the availability', async () => {
    const { slug, service, ana } = await setupBusiness(app);
    const startsAt = spTime(date, '10:00');

    const res = await http()
      .post(`/api/public/${slug}/bookings`)
      .send({ serviceId: service.id, professionalId: ana.id, startsAt, customer: customer(1) })
      .expect(201);

    expect(res.body).toMatchObject({
      status: 'scheduled',
      startsAt,
      priceCents: 5000,
      professional: { name: 'Ana' },
      canCancel: true,
    });
    expect(res.body.token).toHaveLength(32);

    const sent = mail.outbox.at(-1);
    expect(sent?.to).toBe('cliente1@exemplo.com');
    expect(sent?.subject).toContain('Agendamento confirmado');
    expect(sent?.html).toContain(`/agendamento/${res.body.token}`);

    const availability = await http()
      .get(
        `/api/public/${slug}/availability?serviceId=${service.id}&date=${date}&professionalId=${ana.id}`,
      )
      .expect(200);
    const times = availability.body.slots.map((slot: { startsAt: string }) => slot.startsAt);
    expect(times).not.toContain(spTime(date, '09:30'));
    expect(times).not.toContain(spTime(date, '10:00'));
    expect(times).not.toContain(spTime(date, '10:30'));
    expect(times).toContain(spTime(date, '09:00'));
    expect(times).toContain(spTime(date, '11:00'));
  });

  it('allows only one of many simultaneous bookings for the same time', async () => {
    const { slug, service, ana } = await setupBusiness(app);
    const startsAt = spTime(date, '14:00');

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        http()
          .post(`/api/public/${slug}/bookings`)
          .send({
            serviceId: service.id,
            professionalId: ana.id,
            startsAt,
            customer: customer(100 + i),
          }),
      ),
    );

    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    const refused = results.filter((res) => res.status === 409);
    expect(refused).toHaveLength(9);
    for (const res of refused) expect(res.body.error.code).toBe('slot_unavailable');
  });

  it('spreads "any professional" bookings among the team', async () => {
    const { slug, service } = await setupBusiness(app);
    const startsAt = spTime(date, '15:00');

    const book = (n: number) =>
      http()
        .post(`/api/public/${slug}/bookings`)
        .send({ serviceId: service.id, startsAt, customer: customer(200 + n) });

    const first = await book(1).expect(201);
    const second = await book(2).expect(201);
    expect(new Set([first.body.professional.name, second.body.professional.name])).toEqual(
      new Set(['Ana', 'Bia']),
    );

    await book(3).expect(409);
  });

  it('refuses times that are not offered (outside hours or off the grid)', async () => {
    const { slug, service } = await setupBusiness(app);
    for (const time of ['08:00', '17:30', '10:10']) {
      const res = await http()
        .post(`/api/public/${slug}/bookings`)
        .send({ serviceId: service.id, startsAt: spTime(date, time), customer: customer(300) })
        .expect(409);
      expect(res.body.error.code).toBe('slot_unavailable');
    }
  });

  it('keeps time off out of the availability', async () => {
    const { owner, slug, service, ana } = await setupBusiness(app);
    await owner
      .post(`/api/professionals/${ana.id}/time-off`, {
        startsAt: spTime(date, '09:00'),
        endsAt: spTime(date, '13:00'),
        reason: 'Médico',
      })
      .expect(201);

    const res = await http()
      .get(
        `/api/public/${slug}/availability?serviceId=${service.id}&date=${date}&professionalId=${ana.id}`,
      )
      .expect(200);
    expect(res.body.slots[0].startsAt).toBe(spTime(date, '13:00'));
  });

  it('validates the phone number', async () => {
    const { slug, service } = await setupBusiness(app);
    const res = await http()
      .post(`/api/public/${slug}/bookings`)
      .send({
        serviceId: service.id,
        startsAt: spTime(date, '09:00'),
        customer: { name: 'Fulano', phone: '123' },
      })
      .expect(400);
    expect(res.body.error.code).toBe('invalid_phone');
  });

  describe('managing a booking with its link', () => {
    async function booked(time = '11:00') {
      const business = await setupBusiness(app);
      const res = await http()
        .post(`/api/public/${business.slug}/bookings`)
        .send({
          serviceId: business.service.id,
          startsAt: spTime(date, time),
          customer: customer(400),
        })
        .expect(201);
      return { ...business, token: res.body.token as string };
    }

    it('cancels and frees the time', async () => {
      const { token, slug, service } = await booked();
      const res = await http().post(`/api/public/bookings/${token}/cancel`).expect(200);
      expect(res.body).toMatchObject({ status: 'canceled', canCancel: false });

      await http().post(`/api/public/bookings/${token}/cancel`).expect(409);
      await http()
        .post(`/api/public/${slug}/bookings`)
        .send({ serviceId: service.id, startsAt: spTime(date, '11:00'), customer: customer(401) })
        .expect(201);
    });

    it('serves an .ics file for the calendar', async () => {
      const { token } = await booked();
      const res = await http().get(`/api/public/bookings/${token}/calendar.ics`).expect(200);
      expect(res.headers['content-type']).toContain('text/calendar');
      expect(res.text).toContain('BEGIN:VEVENT');
      expect(res.text).toContain(
        `DTSTART:${spTime(date, '11:00').replace(/[-:]/g, '').replace('.000', '')}`,
      );
    });

    it('answers 404 for an unknown token', async () => {
      await http().get('/api/public/bookings/nao-existe').expect(404);
    });
  });

  describe('dashboard', () => {
    it('books by phone, even outside the online grid, but never overlapping', async () => {
      const { owner, service, ana } = await setupBusiness(app);

      const created = await owner
        .post('/api/appointments', {
          professionalId: ana.id,
          serviceId: service.id,
          startsAt: spTime(date, '18:30'),
          customer: { name: 'Walk-in', phone: '44988887777' },
        })
        .expect(201);
      expect(created.body).toMatchObject({
        status: 'scheduled',
        customer: { phone: '+5544988887777' },
      });

      const overlap = await owner
        .post('/api/appointments', {
          professionalId: ana.id,
          serviceId: service.id,
          startsAt: spTime(date, '19:00'),
          customer: { name: 'Outro', phone: '44988887778' },
        })
        .expect(409);
      expect(overlap.body.error.code).toBe('slot_unavailable');
    });

    it('lists the week and moves appointments through their statuses', async () => {
      const { owner, slug, service } = await setupBusiness(app);
      await http()
        .post(`/api/public/${slug}/bookings`)
        .send({ serviceId: service.id, startsAt: spTime(date, '09:00'), customer: customer(500) })
        .expect(201);

      const list = await owner
        .get(`/api/appointments?from=${spTime(date, '00:00')}&to=${spTime(date, '23:59')}`)
        .expect(200);
      expect(list.body).toHaveLength(1);
      const [appointment] = list.body;
      expect(appointment).toMatchObject({ source: 'online', service: { name: 'Corte' } });

      await owner
        .patch(`/api/appointments/${appointment.id}/status`, { status: 'confirmed' })
        .expect(200);
      await owner
        .patch(`/api/appointments/${appointment.id}/status`, { status: 'completed' })
        .expect(200);
      const back = await owner
        .patch(`/api/appointments/${appointment.id}/status`, { status: 'canceled' })
        .expect(409);
      expect(back.body.error.code).toBe('invalid_status_change');
    });

    it('summarizes the week', async () => {
      const { owner, slug, service } = await setupBusiness(app);
      for (const [n, time] of [
        [1, '09:00'],
        [2, '10:00'],
      ] as const) {
        await http()
          .post(`/api/public/${slug}/bookings`)
          .send({
            serviceId: service.id,
            startsAt: spTime(date, time),
            customer: customer(600 + n),
          })
          .expect(201);
      }

      const res = await owner.get(`/api/dashboard?date=${date}`).expect(200);
      expect(res.body.today).toEqual({ appointments: 2, revenueCents: 10000 });
      expect(res.body.week.appointments).toBe(2);
      // 2 hours booked out of 2 professionals × 7 days × 9 hours.
      expect(res.body.week.occupancy).toBeCloseTo(2 / 126, 5);
    });
  });

  describe('reminders', () => {
    it('reminds each customer once, even with two schedulers running at the same time', async () => {
      const { slug, service } = await setupBusiness(app);
      const res = await http()
        .post(`/api/public/${slug}/bookings`)
        .send({ serviceId: service.id, startsAt: spTime(date, '16:00'), customer: customer(700) })
        .expect(201);

      const notifications = app.get(NotificationsService);
      const dayBefore = new Date(new Date(res.body.startsAt).getTime() - 20 * 60 * 60 * 1000);
      const before = mail.outbox.length;

      const [a, b] = await Promise.all([
        notifications.sendDueReminders(dayBefore),
        notifications.sendDueReminders(dayBefore),
      ]);

      const reminders = mail.outbox
        .slice(before)
        .filter(
          (sent) => sent.subject.startsWith('Lembrete') && sent.to === 'cliente700@exemplo.com',
        );
      expect(reminders).toHaveLength(1);
      expect(a + b).toBeGreaterThanOrEqual(1);
    });
  });
});
