import { expect, it } from 'vitest';
import { formatPetAge } from './petPresentation';

it('uses completed calendar years, months or days at UTC date boundaries', () => {
  const today = new Date('2026-04-04T00:00:00Z');
  expect(formatPetAge('2024-04-04', 'es-ES', today)).toBe('2 años');
  expect(formatPetAge('2025-04-05', 'en-GB', today)).toBe('11 months');
  expect(formatPetAge('2026-04-03', 'ca-ES', today)).toBe('1 dia');
  expect(formatPetAge('2027-01-01', 'en-GB', today)).toBeNull();
  expect(formatPetAge('', 'en-GB', today)).toBeNull();
});
