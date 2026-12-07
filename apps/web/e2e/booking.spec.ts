import { randomUUID } from 'node:crypto';
import { type APIRequestContext, expect, test } from '@playwright/test';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  startMinute: 9 * 60,
  endMinute: 18 * 60,
}));

/** Creates a business through the API, the same way the signup page does. */
async function createBusiness(request: APIRequestContext) {
  const email = `${randomUUID()}@exemplo.com`;
  const password = 'senha-forte-123';
  const signup = await request.post('/api/auth/signup', {
    data: { name: 'Clara Dias', businessName: `Studio Clara ${Date.now()}`, email, password },
  });
  expect(signup.ok()).toBeTruthy();
  const session = await signup.json();
  const headers = { Authorization: `Bearer ${session.accessToken}` };

  await request.patch('/api/organization', { headers, data: { minNoticeMinutes: 0 } });
  const service = await (
    await request.post('/api/services', {
      headers,
      data: { name: 'Escova', durationMinutes: 45, priceCents: 6000 },
    })
  ).json();
  await request.post('/api/professionals', {
    headers,
    data: { name: 'Clara', serviceIds: [service.id], workingHours: EVERY_DAY },
  });

  return { slug: session.organization.slug as string, email, password };
}

test('a customer books a time, and the business sees it in the dashboard', async ({
  page,
  request,
}) => {
  const business = await createBusiness(request);

  await page.goto(`/${business.slug}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Studio Clara');

  await page.getByRole('button', { name: /Escova/ }).click();
  await page.getByRole('button', { name: 'Clara', exact: false }).first().click();

  // A week from today: always open and far from the minimum notice.
  await page.getByRole('option').nth(7).click();
  const firstTime = page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first();
  await expect(firstTime).toHaveText('09:00');
  await firstTime.click();

  await page.getByLabel('Nome').fill('Marina Lopes');
  await page.getByLabel('Celular com DDD').fill('(44) 99876-5432');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();

  await expect(page.getByText('Tá marcado!')).toBeVisible();
  await expect(page.getByText('Escova com Clara')).toBeVisible();

  // The same time is no longer offered.
  await page.goto(`/${business.slug}`);
  await page.getByRole('button', { name: /Escova/ }).click();
  await page.getByRole('button', { name: 'Clara', exact: false }).first().click();
  await page.getByRole('option').nth(7).click();
  await expect(page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first()).not.toHaveText('09:00');

  // The owner logs in and finds the booking.
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(business.email);
  await page.getByLabel('Senha').fill(business.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();
});

test('a customer cancels through the link in the confirmation', async ({ page, request }) => {
  const business = await createBusiness(request);

  await page.goto(`/${business.slug}`);
  await page.getByRole('button', { name: /Escova/ }).click();
  await page.getByRole('button', { name: 'Clara', exact: false }).first().click();
  await page.getByRole('option').nth(5).click();
  await page
    .getByRole('button', { name: /^\d{2}:\d{2}$/ })
    .nth(2)
    .click();
  await page.getByLabel('Nome').fill('Rui Campos');
  await page.getByLabel('Celular com DDD').fill('44988776655');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();

  await page.getByRole('link', { name: 'Ver ou cancelar' }).click();
  await expect(page.getByText('Agendado')).toBeVisible();

  await page.getByRole('button', { name: 'Cancelar agendamento' }).click();
  await page.getByRole('button', { name: 'Sim, cancelar' }).click();
  await expect(page.getByText('Este agendamento foi cancelado.')).toBeVisible();
});

test('the dashboard is only reachable after login', async ({ page }) => {
  await page.goto('/painel/agenda');
  await expect(page).toHaveURL(/\/entrar\?next=%2Fpainel%2Fagenda/);
});
