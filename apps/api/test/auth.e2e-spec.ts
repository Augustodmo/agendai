import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, setupBusiness, signup, withToken } from './helpers.js';

function refreshCookie(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[];
  const cookie = header.find((value) => value.startsWith('agendai_rt='));
  if (!cookie) throw new Error('no refresh cookie');
  return cookie.split(';')[0] as string;
}

describe('Auth', () => {
  let app: INestApplication;
  const email = `${randomUUID()}@exemplo.com`;

  beforeAll(async () => {
    app = await createTestApp();
    await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        name: 'Augusto',
        businessName: 'Barbearia do Zé',
        email,
        password: 'senha-forte-123',
      })
      .expect(201);
  });

  afterAll(() => app.close());

  const login = () =>
    request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'senha-forte-123' })
      .expect(200);

  it('creates the business with a slug and sets an httpOnly refresh cookie', async () => {
    const res = await login();
    expect(res.body).toMatchObject({
      user: { email, role: 'owner' },
      organization: { name: 'Barbearia do Zé' },
      expiresIn: 900,
    });
    expect(res.body.organization.slug).toMatch(/^barbearia-do-ze/);

    const cookie = (res.headers['set-cookie'] as unknown as string[])[0] as string;
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/auth');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('gives the same answer for an unknown e-mail and a wrong password', async () => {
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'ninguem@exemplo.com', password: 'qualquer' })
      .expect(401);
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'errada-errada' })
      .expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('rotates the refresh token on every use', async () => {
    const first = refreshCookie(await login());
    const res = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', first)
      .expect(200);

    expect(res.body.accessToken).toBeTruthy();
    expect(refreshCookie(res)).not.toBe(first);
  });

  it('revokes the whole session when an old refresh token is reused', async () => {
    const stolen = refreshCookie(await login());
    const http = app.getHttpServer();

    const legit = refreshCookie(
      await request(http).post('/api/auth/refresh').set('Cookie', stolen).expect(200),
    );

    const replay = await request(http).post('/api/auth/refresh').set('Cookie', stolen).expect(401);
    expect(replay.body.error.code).toBe('refresh_token_reused');

    // The legitimate client's newer token died with the family.
    const after = await request(http).post('/api/auth/refresh').set('Cookie', legit).expect(401);
    expect(after.body.error.code).toBe('refresh_token_reused');
  });

  it('logs out', async () => {
    const cookie = refreshCookie(await login());
    const http = app.getHttpServer();
    await request(http).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(http).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
  });

  it('protects private routes', async () => {
    await request(app.getHttpServer()).get('/api/services').expect(401);
    await request(app.getHttpServer())
      .get('/api/services')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);
  });

  it('refuses a duplicated e-mail', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({ name: 'Outra', businessName: 'Outra', email, password: 'senha-forte-123' })
      .expect(409);
    expect(res.body.error.code).toBe('email_taken');
  });
});

describe('Permissions and tenant isolation', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app.close());

  it('lets staff see the agenda but not change the catalog', async () => {
    const owner = await signup(app);
    const staffEmail = `${randomUUID()}@exemplo.com`;
    await owner
      .post('/api/organization/members', {
        name: 'Recepção',
        email: staffEmail,
        password: 'senha-forte-123',
        role: 'staff',
      })
      .expect(201);

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: staffEmail, password: 'senha-forte-123' })
      .expect(200);
    const staff = withToken(app, res.body.accessToken, res.body.organization);

    await staff.get('/api/services').expect(200);
    await staff.get('/api/dashboard').expect(200);
    const denied = await staff
      .post('/api/services', { name: 'X', durationMinutes: 30, priceCents: 100 })
      .expect(403);
    expect(denied.body.error.code).toBe('forbidden');
    await staff.patch('/api/organization', { name: 'Hacked' }).expect(403);
  });

  it('never exposes another business’s data', async () => {
    const a = await setupBusiness(app);
    const b = await signup(app);

    await b.patch(`/api/services/${a.service.id}`, { priceCents: 1 }).expect(404);
    await b.patch(`/api/professionals/${a.ana.id}`, { name: 'Invadido' }).expect(404);
    await b.post('/api/professionals', { name: 'Eu', serviceIds: [a.service.id] }).expect(400);

    const services = await b.get('/api/services').expect(200);
    expect(services.body).toEqual([]);
  });
});
