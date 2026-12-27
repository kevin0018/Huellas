import { test, expect } from './fixtures';
import { backgroundAlpha } from './surfaces';

test('chat holds the reading position, isolates incoming messages and confirms reads at the bottom', async ({ accounts, page }) => {
  const owner = await accounts.create();
  const helper = await accounts.create();
  const create = async (title: string) => {
    const response = await owner.api.post('chat/conversations', { data: { title, participantIds: [helper.id] } });
    expect(response.ok()).toBe(true);
    return (await response.json()).data.id as number;
  };
  const main = await create('Visitas a gatos en casa');
  const other = await create('Paseos de fin de semana');
  const incoming = async (id: number, content: string) => {
    const response = await helper.api.post(`chat/conversations/${id}/messages`, { data: { content } });
    expect(response.status()).toBe(201);
  };
  const unread = async () => (await (await owner.api.get('chat/messages/unread/count')).json()).data.count;
  await incoming(main, 'Primer mensaje. '.repeat(120));
  await incoming(main, 'Última visita');
  await incoming(other, 'Otro hilo');
  await page.setViewportSize({ width: 1331, height: 768 });
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico', { exact: true }).fill(owner.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).click();
  await page.waitForURL('**/user-home');
  await page.getByRole('link', { name: 'Mis chats' }).click();
  const visits = page.getByRole('button', { name: /Visitas a gatos/ });
  await expect(visits).toHaveAccessibleName(/2 mensajes sin leer/);
  await visits.click();
  await expect(visits).toBeFocused();
  const log = page.getByRole('log');
  await expect(log.getByText('Última visita')).toBeInViewport();
  await expect(page.locator('.chat-thread')).toHaveCSS('border-top-left-radius', '0px');
  await expect(page.locator('.chat-thread')).toHaveCSS('border-bottom-left-radius', '0px');
  await expect(page.locator('.chat-thread__header')).toHaveCSS('border-top-left-radius', '0px');
  await expect(page.locator('.chat-thread__composer')).toHaveCSS('border-bottom-left-radius', '0px');
  expect(await backgroundAlpha(page.locator('.chat-thread'))).toBe(0);
  const historyAlpha = await backgroundAlpha(log);
  expect(historyAlpha).toBeGreaterThan(0);
  expect(historyAlpha).toBeLessThan(255);
  for (const selector of ['.chat-sidebar', '.chat-thread__header', '.chat-thread__composer', '.ui-chat-bubble--other']) {
    const surface = page.locator(selector).first();
    expect(await backgroundAlpha(surface)).toBe(255);
    await expect(surface).toHaveCSS('opacity', '1');
  }
  for (const pane of [log, page.locator('.chat-conversation-list')]) {
    await expect(pane).toHaveCSS('overflow-y', 'auto');
    await expect(pane).toHaveCSS('scrollbar-width', 'thin');
    await expect(pane).not.toHaveCSS('scrollbar-color', 'auto');
  }
  await expect.poll(unread).toBe(1);
  await expect(visits.locator('.conversation-unread')).toHaveCount(0);
  await log.focus();
  await page.keyboard.press('Home');
  await expect.poll(() => log.evaluate(node => node.scrollTop)).toBe(0);
  await expect(page.getByRole('button', { name: 'Ir al final' })).toBeVisible();
  await incoming(other, 'Otro mensaje privado');
  await expect(page.getByRole('button', { name: /Paseos de fin/ })).toHaveAccessibleName(/2 mensajes sin leer/);
  await expect(log.getByText('Otro mensaje privado')).toHaveCount(0);
  await incoming(main, 'Visita confirmada');
  const jump = page.getByRole('button', { name: 'Mensajes nuevos' });
  await expect(jump).toBeVisible();
  expect(await log.evaluate(node => node.scrollTop)).toBe(0);
  expect(await unread()).toBe(3);
  await jump.click();
  await expect(log.getByText('Visita confirmada')).toBeInViewport();
  await expect.poll(unread).toBe(2);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width < 400 ? 568 : 768 });
    await expect(page.getByRole('textbox', { name: 'Mensaje' })).toBeInViewport();
    await expect(log.getByText('Visita confirmada')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
  }
  const back = page.getByRole('button', { name: 'Conversaciones', exact: true });
  const otherRow = page.getByRole('button', { name: /Paseos de fin/ });
  await back.press('Enter');
  await expect(visits).toBeFocused();
  await otherRow.press('Enter');
  await expect(back).toBeFocused();
  await expect(log.getByText('Otro mensaje privado')).toBeInViewport();
  await expect(log.getByText('Visita confirmada')).toHaveCount(0);
  await expect.poll(unread).toBe(0);

  const input = page.getByRole('textbox', { name: 'Mensaje' });
  await input.fill('Confirmado');
  await input.press('Enter');
  await expect(log.getByText('Confirmado', { exact: true })).toBeInViewport();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await page.keyboard.type('Nueva frase');
  await expect(input).toHaveValue('Nueva frase');
  await back.press('Enter');
  await expect(otherRow).toBeFocused();
  await visits.press('Enter');
  await expect(input).toHaveValue('');
  await back.press('Enter');
  await otherRow.press('Enter');
  await expect(input).toHaveValue('Nueva frase');
});
