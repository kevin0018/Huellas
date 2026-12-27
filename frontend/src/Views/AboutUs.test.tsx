// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { TestLanguageProvider, switchLanguage } from '../test/language';
import AboutUs from './AboutUs';
import { expectNoCriticalAccessibilityViolations } from '../test/accessibility';

afterEach(() => { cleanup(); localStorage.clear(); });

it('localizes the purpose of Huellas and preserves the team and its profile links', () => {
  render(<TestLanguageProvider><AboutUs /></TestLanguageProvider>);
  const heading = screen.getByRole('heading', { level: 1 });
  expect(screen.getByText(/Creamos Huellas porque/)).toBeInTheDocument();
  expect(screen.getByText('Desarrollador Full-Stack')).toBeInTheDocument();
  switchLanguage('English');
  expect(heading).toHaveTextContent('More time together. Better care.');
  expect(screen.getByRole('region', { name: 'A health book for each pet' })).toHaveTextContent('when the link expires');
  expect(screen.getByRole('region', { name: 'Help from neighbours' })).toHaveTextContent('volunteer posts');
  expect(screen.getAllByText('Full-Stack Developer')).toHaveLength(4);
  switchLanguage('Català');
  expect(heading).toHaveTextContent('Més temps junts. Més cura.');
  expect(screen.getByRole('region', { name: 'Una cartilla per animal' })).toHaveTextContent('quan caduca');
  expect(screen.getByRole('region', { name: 'Ajuda entre veïns' })).toHaveTextContent('tauler de voluntariat');
  expect(screen.getByText('Desenvolupador Full-Stack')).toBeInTheDocument();
  expect(screen.getAllByText('Desenvolupadora Full-Stack')).toHaveLength(3);
  switchLanguage('Español');
  expect(heading).toHaveTextContent('Más tiempo juntos. Más cuidado.');
  expect(screen.getByRole('region', { name: 'Ayuda entre vecinos' })).toHaveTextContent('por chat');
  for (const name of ['Kevin Hernandez', 'Adriana Elias', 'Aroa Granja', 'Fernanda Montalvan']) {
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    for (const platform of ['GitHub', 'LinkedIn']) {
      const link = screen.getByRole('link', { name: `${platform} · ${name}` });
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link.getAttribute('href')).toContain(platform.toLowerCase() + '.com/');
    }
  }
});

it('provides a main landmark and named sections without accessibility violations', async () => {
  const { container } = render(<TestLanguageProvider><AboutUs /></TestLanguageProvider>);
  expect(screen.getByRole('main')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Más tiempo juntos. Más cuidado.');
  expect(screen.getAllByRole('region')).toHaveLength(3);
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  await expectNoCriticalAccessibilityViolations(container);
});
