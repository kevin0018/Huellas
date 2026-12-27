import { readFile } from 'node:fs/promises';
import { test, expect, createPet } from './fixtures';

test('review, download, share and revoke just one day of vaccines from the health book', async ({ accounts, page }) => {
  const owner = await accounts.create();
  const pet = await createPet(owner.api, { allergies: 'Private allergy' });
  const petPath = `pets/${pet.id}`;
  for (const [title, occurredAt] of [
    ['Earlier dose', '2026-01-09T23:59:59.999Z'],
    ['First dose', '2026-01-10T00:00:00.000Z'],
    ['Last dose', '2026-01-10T23:59:59.999Z'],
    ['Later dose', '2026-01-11T00:00:00.000Z'],
  ]) {
    const response = await owner.api.post(`${petPath}/health-events`, { data: { type: 'VACCINATION', title, occurredAt } });
    expect(response.status()).toBe(201);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico', { exact: true }).fill(owner.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/user-home$/);
  await page.goto(`/${petPath}/health`);
  const share = page.getByRole('button', { name: /^Compartir/ });
  await share.click();
  const preview = page.getByRole('button', { name: 'Vista previa del enlace' });
  await expect(preview).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Vacunas' }).check();
  await page.locator('#summary-from').fill('2026-01-10');
  await page.locator('#summary-to').fill('2026-01-10');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar HTML' }).click();
  const html = await readFile(await (await downloading).path(), 'utf8');
  expect(html).toContain('First dose');
  expect(html).toContain('Last dose');
  expect(html).not.toMatch(/Miso E2E|E2E Owner|Private allergy|Earlier dose|Later dose/);

  await preview.click();
  const dialog = page.getByRole('dialog');
  const frame = dialog.locator('iframe');
  await expect(frame).toHaveAttribute('srcdoc', html);
  await expect(frame.contentFrame().getByText('First dose')).toBeVisible();
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  expect(await (await owner.api.get(`${petPath}/health-shares`)).json()).toEqual([]);

  await preview.click();
  await dialog.getByRole('button', { name: 'Crear enlace de 24 horas' }).click();
  const link = page.getByRole('link', { name: /shared-health/ });
  await expect(link).toBeVisible();
  const opened = page.waitForEvent('popup');
  await link.click();
  const recipient = await opened;
  await expect(recipient.getByText('First dose')).toBeVisible();
  await expect(recipient.getByText('Last dose')).toBeVisible();
  await expect(recipient).toHaveTitle('Resumen sanitario');
  await expect(recipient.locator('body')).not.toContainText(/Miso E2E|E2E Owner|Private allergy|Earlier dose|Later dose/);

  await page.reload();
  await share.click();
  const revoke = page.getByRole('button', { name: 'Revocar enlace' });
  await expect(revoke).toBeVisible();
  await expect(link).toHaveCount(0);
  await revoke.click();
  await expect(revoke).toHaveCount(0);
  const revoked = await recipient.reload();
  expect(revoked?.status()).toBe(404);
  expect(revoked?.headers()['cache-control']).toBe('private, no-store');
  await expect(recipient.locator('body')).not.toContainText('First dose');
});
