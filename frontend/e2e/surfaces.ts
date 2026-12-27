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

// Bound contrast even where the pet print is as bright or dark as possible.
export function contrastOnPrint(locator: Locator) {
  return locator.evaluate(element => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    const styles = getComputedStyle(element);
    function luminance(...layers: string[]) {
      ctx.clearRect(0, 0, 1, 1);
      for (const layer of layers) {
        ctx.fillStyle = layer;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, value => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const print = document.documentElement.classList.contains('dark') ? 'white' : 'black';
    const paper = luminance(print, styles.getPropertyValue('--print-wash'));
    const text = luminance(styles.color);
    return (Math.max(paper, text) + 0.05) / (Math.min(paper, text) + 0.05);
  });
}
