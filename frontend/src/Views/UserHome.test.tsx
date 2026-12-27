// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ReminderFeed } from '../composition/applicationServices';
import { TestLanguageProvider, switchLanguage } from '../test/language';
import UserHome from './UserHome';
import { expectNoCriticalAccessibilityViolations } from '../test/accessibility';

const services = vi.hoisted(() => ({
  pets: { getUserPets: vi.fn() },
  reminders: { list: vi.fn(), action: vi.fn(), preferences: vi.fn() },
}));
vi.mock('../composition/applicationServices', () => ({ applicationServices: services }));
vi.mock('../modules/auth/infra/AuthService', () => ({ AuthService: {
  isAuthenticated: () => true,
  getUser: () => ({ id: 1, name: 'María', lastName: 'García', email: 'maria@example.com', type: 'owner' }),
} }));

const feed: ReminderFeed = {
  preferences: { enabled: true, leadDays: 7 },
  reminders: [{ id: 1, petId: 9, petName: 'Miso', source: 'PREVENTIVE_PLAN', title: 'Revisión de Miso',
    dueAt: '2026-09-18T12:00:00.000Z', status: 'PENDING', notifyNow: true }],
};

beforeEach(() => {
  vi.resetAllMocks();
  services.pets.getUserPets.mockResolvedValue([{ id: 9, name: 'Miso', type: 'cat' }]);
  services.reminders.list.mockResolvedValue(feed);
});
afterEach(() => { cleanup(); localStorage.clear(); });

function renderHome() {
  return render(<TestLanguageProvider><MemoryRouter><UserHome /></MemoryRouter></TestLanguageProvider>);
}

it('switches reminders, dates, pet cards and actions without reloading the dashboard', async () => {
  renderHome();
  expect(await screen.findByRole('heading', { name: '1 cuidado necesita tu atención' })).toBeInTheDocument();
  switchLanguage('English');
  expect(screen.getByRole('heading', { name: '1 care task needs your attention' })).toBeInTheDocument();
  expect(screen.getByLabelText('18 September 2026')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: "Open Miso's profile" })).toHaveAttribute('href', '/pets/9');
  expect(screen.getByText('Cat')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reminder preferences' }));
  expect(screen.getByRole('option', { name: '7 days' })).toBeInTheDocument();
  expect(screen.getByText('Revisión de Miso')).toBeInTheDocument();

  switchLanguage('Català');
  expect(screen.getByRole('heading', { name: '1 cura necessita la teva atenció' })).toBeInTheDocument();
  expect(screen.getByLabelText(/18 de setembre del? 2026/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Obre el perfil de Miso' })).toBeInTheDocument();
  expect(screen.getByText('Gat')).toBeInTheDocument();
  expect(services.reminders.list).toHaveBeenCalledOnce();
  expect(services.pets.getUserPets).toHaveBeenCalledOnce();

  services.reminders.action.mockResolvedValue(undefined);
  services.reminders.list.mockResolvedValue({ ...feed, reminders: [] });
  fireEvent.click(screen.getByRole('button', { name: /Revisión de Miso/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Completa' }));
  await waitFor(() => expect(services.reminders.action).toHaveBeenCalledWith(1, 'complete', undefined));
  await screen.findByText(/No hi ha accions pendents/);
  switchLanguage('English');
  expect(screen.getByText(/There are no pending actions/)).toBeInTheDocument();
});

it('localizes plural priorities and paused and empty dashboard states', async () => {
  services.pets.getUserPets.mockResolvedValue([]);
  services.reminders.list.mockResolvedValue({ ...feed, reminders: [
    ...feed.reminders, { ...feed.reminders[0], id: 2, petId: 10, petName: 'Luna' },
  ] });
  renderHome();
  await screen.findByRole('heading', { name: '2 cuidados necesitan tu atención' });
  switchLanguage('English');
  expect(screen.getByRole('heading', { name: '2 care tasks need your attention' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: "You don't have any pets yet" })).toBeInTheDocument();

  services.reminders.preferences.mockResolvedValue(undefined);
  services.reminders.list.mockResolvedValue({ preferences: { enabled: false, leadDays: 7 }, reminders: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Reminder preferences' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'In-app notifications' }));
  await screen.findByText(/Reminders are paused/);
  expect(services.reminders.preferences).toHaveBeenCalledWith(false, 7);
  switchLanguage('Català');
  expect(screen.getByText(/Els recordatoris estan pausats/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Encara no tens mascotes' })).toBeInTheDocument();
});

it.each([0, 1, 6, 20])('lists %i pets and filters larger families without changing the agenda', async count => {
  const pets = Array.from({ length: count }, (_, index) => ({
    id: index + 9, type: 'cat', sex: 'female', birthDate: '2021-01-05',
    name: index === 0 ? 'Sésamo' : `Mascota ${index}`, race: index === 0 ? 'Siamés' : null,
    profileImageUrl: index === 0 ? '/pets/cat1.jpg' : null,
  }));
  services.pets.getUserPets.mockResolvedValue(pets);
  services.reminders.list.mockResolvedValue({ ...feed, reminders: [] });
  renderHome();
  const family = within(await screen.findByRole('region', { name: 'Mis animales' }));
  expect(family.queryAllByRole('link')).toHaveLength(count * 2);
  expect(screen.queryByRole('button', { name: 'Ver todos' })).not.toBeInTheDocument();
  if (count < 6) {
    expect(family.queryByRole('searchbox')).not.toBeInTheDocument();
    return;
  }
  const input = family.getByRole('searchbox');
  for (const value of ['sesamo', ' SIAMES ']) {
    fireEvent.change(input, { target: { value } });
    expect(family.getAllByRole('listitem')).toHaveLength(1);
    expect(family.getByRole('link', { name: 'Abrir el perfil de Sésamo' })).toHaveAttribute('href', '/pets/9');
    expect(family.getByRole('link', { name: 'Abrir cartilla · Sésamo' })).toHaveAttribute('href', '/pets/9/health');
  }
  const card = family.getByRole('listitem');
  fireEvent.error(card.querySelector('img')!);
  expect(card.querySelector('svg[data-species="cat"]')).toBeInTheDocument();
  fireEvent.change(input, { target: { value: 'absent' } });
  expect(family.getByRole('status')).toHaveTextContent('No se encontraron animales');
  fireEvent.click(family.getByRole('button', { name: 'Borrar búsqueda' }));
  expect(family.getAllByRole('listitem')).toHaveLength(count);
  expect(services.pets.getUserPets).toHaveBeenCalledOnce();
  expect(services.reminders.list).toHaveBeenCalledOnce();
});

it('prioritizes alerts, retains multiple tasks for one pet and exposes the full agenda', async () => {
  const task = feed.reminders[0];
  services.reminders.list.mockResolvedValue({ ...feed, reminders: [
    { ...task, id: 2, title: 'Control futuro', dueAt: '2099-01-01T12:00:00Z', notifyNow: false },
    { ...task, id: 3, title: 'Control anterior', dueAt: '2020-03-20T12:00:00Z' },
    { ...task, id: 4, title: 'Cita: VACCINATION', source: 'APPOINTMENT', dueAt: '2020-02-01T12:00:00Z' },
    { ...task, id: 5, title: 'Revisión anual', dueAt: '2020-05-01T12:00:00Z' },
  ] });
  const { container } = renderHome();
  const agenda = within(await screen.findByRole('region', { name: 'Siguientes cuidados' }));
  expect(agenda.getByText('3 cuidados necesitan tu atención')).toBeInTheDocument();
  expect(agenda.getAllByRole('listitem')).toHaveLength(2);
  expect(agenda.getAllByRole('listitem')[0]).toHaveTextContent('Vacunación');
  expect(screen.getByRole('link', { name: 'Abrir el perfil de Miso' })).toHaveAccessibleDescription(/3 cuidados vencidos/);
  fireEvent.click(agenda.getByRole('button', { name: 'Ver todos' }));
  expect(agenda.getAllByRole('listitem')).toHaveLength(4);
  expect(agenda.getAllByRole('listitem')[3]).toHaveTextContent('Control futuro');
  fireEvent.click(agenda.getByRole('button', { name: /Control futuro/ }));
  expect(agenda.getByRole('link', { name: 'Abrir cartilla' })).toHaveAttribute('href', '/pets/9/health');
  await expectNoCriticalAccessibilityViolations(container);
  fireEvent.click(agenda.getByRole('button', { name: 'Posponer 7 días' }));
  await waitFor(() => expect(services.reminders.action).toHaveBeenCalledWith(2, 'postpone', 7));
  fireEvent.click(agenda.getByRole('button', { name: 'Ver menos' }));
  expect(agenda.getAllByRole('listitem')).toHaveLength(2);
});

it('keeps due tasks available while notifications are paused', async () => {
  services.reminders.list.mockResolvedValue({
    preferences: { enabled: false, leadDays: 14 },
    reminders: [{ ...feed.reminders[0], dueAt: '2021-02-01T12:00:00Z', notifyNow: false }],
  });
  renderHome();
  expect(await screen.findByText('Los recordatorios están pausados.')).toBeVisible();
  expect(screen.getByText('1 cuidado vencido')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Revisión de Miso/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar aviso' }));
  await waitFor(() => expect(services.reminders.action).toHaveBeenCalledWith(1, 'cancel', undefined));
});
