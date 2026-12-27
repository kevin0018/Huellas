import type { Locator } from '@playwright/test';

// Canvas resolves both theme colors and color-mix() without parsing CSS strings.
export function backgroundAlpha(locator: Locator) {
  return locator.evaluate(element => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.fillStyle = getComputedStyle(element).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data[3];
  });
}
