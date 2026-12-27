import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { contrastOnPrint } from './surfaces';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

async function expectNoTrailingScroll(page: Page, lastRegion: string) {
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  const extraHeight = await page.getByRole('region', { name: lastRegion }).evaluate(section => {
    const bottom = section.getBoundingClientRect().bottom + window.scrollY;
    return document.documentElement.scrollHeight - Math.max(window.innerHeight, bottom);
  });
  expect(Math.abs(extraHeight)).toBeLessThanOrEqual(1);
}

for (const width of [375, 1440]) {
  test(`pet → health event → next care persists at ${width}px`, async ({ page, accounts }) => {
    const account = await accounts.create();
    const petName = 'MisoBigotesLargosDeLaCasaDelJardín';
    await page.setViewportSize({ width, height: 900 });
    if (width === 375) await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/login');
    await page.getByLabel('Correo Electrónico', { exact: true }).fill(account.email);
    await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).click();
    await expect(page).toHaveURL(/\/user-home$/);
    await expect(page.getByRole('heading', { name: 'Todavía no tienes mascotas' })).toBeVisible();
    await expectNoTrailingScroll(page, 'Mis animales');

    if (width === 375) await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.getByRole('link', { name: 'Buscar voluntarios' }).click();
    await expect(page.getByRole('heading', { name: 'Tablón de ayuda' })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Mis anuncios' }).check();
    await expect(page.getByText('Aún no tienes anuncios publicados', { exact: true })).toBeVisible();
    await expectNoTrailingScroll(page, 'Anuncios de voluntariado');
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);

    await page.getByRole('link', { name: 'Huellas, ir al inicio' }).click();
    await expect(page.getByRole('heading', { name: 'Mis cartillas' })).toBeVisible();
    await page.getByRole('link', { name: 'Añadir mascota', exact: true }).click();
    await page.getByLabel(/^Nombre/).fill(petName);
    await page.locator('#type').selectOption('cat');
    await page.locator('#birthDate').fill('2020-04-03');
    const created = page.waitForResponse(response => response.url().endsWith('/api/pets') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Crear mascota', exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const requestId = await response.request().headerValue('X-Request-ID');
    expect(requestId).toMatch(/^[\da-f-]{36}$/);
    expect(await response.headerValue('X-Request-ID')).toBe(requestId);
    const { id } = await response.json();
    await expect(page).toHaveURL(/\/user-home$/);

    let identityRequests = 0;
    page.on('request', request => {
      if (request.url().endsWith(`/api/pets/${id}`)) identityRequests++;
    });
    await page.getByRole('link', { name: `Abrir el perfil de ${petName}`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/pets/${id}$`));
    const profileTitle = page.getByRole('heading', { name: petName, level: 1, exact: true });
    await expect(profileTitle).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await profileTitle.evaluate(heading => heading.scrollWidth - heading.clientWidth)).toBeLessThanOrEqual(0);
    const portrait = page.locator('.book-cover .book-reader');
    const original = await portrait.elementHandle();
    const position = await portrait.boundingBox();
    const expectStableCover = async () => {
      await expect(page.getByRole('contentinfo')).toHaveCount(0);
      expect(await portrait.evaluate((node, first) => node === first, original)).toBe(true);
      expect(await portrait.boundingBox()).toEqual(position);
      expect(identityRequests).toBe(1);
    };
    const planLink = page.getByRole('link', { name: 'Prevención', exact: true });
    await planLink.click();
    await expect(page.getByRole('heading', { name: 'E2E annual checkup', exact: true })).toBeVisible();
    const overdueLabel = page.getByText('Vencido', { exact: true });
    await expect(overdueLabel).toBeVisible();
    if (width === 375) await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await contrastOnPrint(overdueLabel)).toBeGreaterThanOrEqual(4.5);
    await expect(planLink).toBeFocused();
    await expectStableCover();
    await page.getByRole('button', { name: /Registrar realización/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const before = await (await account.api.get('reminders')).json();
    const overdue = before.reminders.find((item: { petId: number; title: string }) => item.petId === id && item.title === 'E2E annual checkup');
    expect(overdue).toBeDefined();

    await page.getByRole('link', { name: 'Cartilla', exact: true }).click();
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
    const bookName = page.getByText(petName, { exact: true });
    await expect(bookName).toBeVisible();
    expect(await bookName.evaluate(name => name.scrollWidth - name.clientWidth)).toBeLessThanOrEqual(0);
    await expectStableCover();
    await page.goBack();
    await expect(planLink).toHaveAttribute('aria-current', 'page');
    await expectStableCover();
    await page.goForward();
    await expect(page.getByRole('heading', { name: 'Historial' })).toBeVisible();
    await expectStableCover();
    await page.getByRole('button', { name: 'Añadir evento', exact: true }).click();
    await page.getByLabel('Tipo', { exact: true }).selectOption('GENERAL_CHECKUP');
    await page.getByLabel('Título', { exact: true }).fill('E2E annual checkup');
    const occurredOn = await page.locator('#health-event-date').inputValue();
    await page.getByRole('button', { name: 'Guardar evento', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'E2E annual checkup', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'E2E annual checkup', exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Prevención', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'E2E annual checkup', exact: true })).toBeVisible();
    const currentLabel = page.locator('article').getByText('Al día', { exact: true });
    await expect(currentLabel).toBeVisible();
    expect(await contrastOnPrint(currentLabel)).toBeGreaterThanOrEqual(4.5);
    const plan = await (await account.api.get(`pets/${id}/procedures`)).json();
    const rule = plan.find((item: { name: string }) => item.name === 'E2E annual checkup');
    expect(rule.status).toBe('DONE');
    expect(rule.lastOccurredAt.slice(0, 10)).toBe(occurredOn);
    expect(new Date(rule.dueAt).getTime() - new Date(rule.lastOccurredAt).getTime()).toBe(365 * 86400000);
    const after = await (await account.api.get('reminders')).json();
    expect(after.reminders.some((item: { id: number }) => item.id === overdue.id)).toBe(false);
    expect(after.reminders).toEqual(expect.arrayContaining([expect.objectContaining({ petId: id, title: 'E2E annual checkup', dueAt: rule.dueAt })]));

    if (width === 375) {
      // Reflow from a tablet to a phone with a real scrollbar gutter.
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.getByRole('link', { name: 'Perfil', exact: true }).click();
      await expect(page.locator('.pet-details')).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      const afterResize = await portrait.boundingBox();
      for (const name of ['Cartilla', 'Prevención', 'Perfil', 'Prevención']) {
        await page.getByRole('link', { name, exact: true }).click();
        await expect(page.locator('.record-nav [aria-current="page"]')).toHaveText(name);
        expect(await portrait.boundingBox()).toEqual(afterResize);
      }
    }
  });
}
