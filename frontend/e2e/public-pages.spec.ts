import { test, expect } from '@playwright/test';

for (const width of [320, 375, 414, 768, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`public pages at ${width}px in ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => localStorage.setItem('theme', value), theme);
      const pageErrors: string[] = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      for (const path of ['/', '/about']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).toHaveAttribute('lang', 'es');
        const footer = page.getByRole('contentinfo');
        if (path === '/') {
          await expect(footer.getByRole('link', { name: 'Sobre Nosotros' })).toHaveAttribute('href', '/about');
        } else {
          await expect(footer).toHaveCount(0);
          const gap = await page.locator('.about-team').evaluate(team =>
            document.documentElement.scrollHeight - Math.max(innerHeight, team.getBoundingClientRect().bottom + scrollY));
          expect(Math.abs(gap)).toBeLessThanOrEqual(1);
        }
        for (const [language, code] of [['English', 'en'], ['Català', 'ca'], ['Español', 'es']]) {
          await page.getByRole('button', { name: /Cambiar idioma|Change language|Canvia l'idioma/ }).click();
          await page.getByRole('button', { name: language, exact: true }).click();
          await expect(page.locator('html')).toHaveAttribute('lang', code);
          if (path === '/about') {
            const aboutCopy = {
              en: ['More time together. Better care.', 'Help from neighbours'],
              ca: ['Més temps junts. Més cura.', 'Ajuda entre veïns'],
              es: ['Más tiempo juntos. Más cuidado.', 'Ayuda entre vecinos'],
            }[code];
            if (!aboutCopy) throw new Error(`Missing About expectations for ${code}`);
            await expect(page.getByRole('heading', { level: 1 })).toHaveText(aboutCopy[0]);
            await expect(page.getByRole('region', { name: aboutCopy[1] })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Kevin Hernandez' })).toBeVisible();
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          // Check actual bounds as overflow:clip can hide a broken layout.
          const overflow = await page.locator('main').evaluate(element =>
            [...element.querySelectorAll('h1,h2,h3,p,a,img')].filter(node => {
              const rect = node.getBoundingClientRect();
              return rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1);
            }).map(node => node.textContent || node.tagName));
          expect(overflow).toEqual([]);
        }
        if (path === '/about') {
          const contrasts = await page.locator('main section, main header').evaluateAll(sections => sections.flatMap(section => {
            const context = document.createElement('canvas').getContext('2d');
            if (!context) throw new Error('Canvas required to resolve rendered CSS colors');
            const luminance = (color: string, base?: string) => {
              context.clearRect(0, 0, 1, 1);
              if (base) {
                context.fillStyle = base;
                context.fillRect(0, 0, 1, 1);
              }
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              const channels = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => {
                const channel = value / 255;
                return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
              });
              return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
            };
            const styles = getComputedStyle(section);
            // Transparent service sections sit directly over the page print.
            // Bound their contrast even for a black or white pixel in the asset.
            const background = styles.backgroundColor === 'rgba(0, 0, 0, 0)'
              ? luminance(styles.getPropertyValue('--print-wash'), document.documentElement.classList.contains('dark') ? 'white' : 'black')
              : luminance(styles.backgroundColor);
            return [...section.querySelectorAll('h1,h1 span,h2,h3,p,a')].map(element => {
              const foreground = luminance(getComputedStyle(element).color);
              return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
            });
          }));
          expect(contrasts.length).toBeGreaterThan(15);
          for (const contrast of contrasts) expect(contrast).toBeGreaterThanOrEqual(4.5);
        }
        await page.screenshot({ path: testInfo.outputPath(`${path === '/' ? 'home' : 'about'}.png`), fullPage: true });
      }
      expect(pageErrors).toEqual([]);
    });
  }
}

test('home links lead to registration and the team without a full-page navigation', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { document.documentElement.dataset.navigationProbe = 'same-document'; });
  await page.getByRole('link', { name: 'Crear mi primera cartilla', exact: true }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.locator('html')).toHaveAttribute('data-navigation-probe', 'same-document');
  await page.goto('/');
  await page.getByRole('link', { name: 'Conoce al Equipo', exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByText('Kevin Hernandez', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Más tiempo juntos. Más cuidado.');
});

test('interface sounds are opt-in and follow the user across pages and reloads', async ({ page }) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.documentElement.dataset.chimes = String(Number(document.documentElement.dataset.chimes || 0) + 1);
      start.call(this, when);
    };
  });
  await page.goto('/');
  const sound = page.getByRole('button', { name: 'Sonidos de la interfaz' });
  const chimes = () => page.evaluate(() => Number(document.documentElement.dataset.chimes || 0));
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('tab', { name: 'Su cartilla' }).click();
  expect(await chimes()).toBe(0);
  await sound.click();
  await expect.poll(chimes).toBe(1);
  await page.getByRole('tab', { name: 'Lo que viene' }).click();
  await expect.poll(chimes).toBe(2);
  await page.getByRole('link', { name: 'Crear mi primera cartilla' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(await chimes()).toBe(0);
});

test('keeps the theme thumb evenly inset at both ends and preserves keyboard selection', async ({ page }) => {
  await page.goto('/');
  const control = page.getByRole('switch', { name: 'Modo oscuro' });
  const aligned = (dark: boolean) => control.evaluate((button, night) => {
    const track = button.querySelector('.theme-switch__track')!.getBoundingClientRect();
    const thumb = button.querySelector('.theme-switch__thumb')!.getBoundingClientRect();
    const above = thumb.top - track.top;
    const below = track.bottom - thumb.bottom;
    const end = night ? track.right - thumb.right : thumb.left - track.left;
    return above > 0 && Math.abs(above - below) < 1 && Math.abs(above - end) < 1;
  }, dark);

  await expect(control).toHaveAttribute('aria-checked', 'false');
  expect(await aligned(false)).toBe(true);
  await control.focus();
  await page.keyboard.press('Space');
  await expect(control).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => aligned(true)).toBe(true);
  await page.reload();
  await expect(control).toHaveAttribute('aria-checked', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await control.click();
  await expect(control).toHaveAttribute('aria-checked', 'false');
  expect(await aligned(false)).toBe(true);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-reveal', '');
});
