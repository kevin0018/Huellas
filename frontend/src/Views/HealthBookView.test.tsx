// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PetRecordLayout from '../features/pets/PetRecordLayout';
import HealthBookView from './HealthBookView';
import { ClientError } from '../shared/errors/ClientError';
import type { HealthEvent } from '../modules/health/HealthEvent';
import { PetSize, PetType, Sex, type Pet } from '../modules/pet/domain/Pet';
import { expectNoCriticalAccessibilityViolations } from '../test/accessibility';
import { TestLanguageProvider, switchLanguage } from '../test/language';

const services = vi.hoisted(() => ({
  healthEvents: {
    create: vi.fn(),
    createShare: vi.fn(),
    delete: vi.fn(),
    deleteDocument: vi.fn(),
    downloadDocument: vi.fn(),
    exportSummary: vi.fn(),
    previewSummary: vi.fn(),
    listShares: vi.fn(),
    list: vi.fn(),
    revokeShare: vi.fn(),
    update: vi.fn(),
    uploadDocument: vi.fn(),
  },
  pets: { getPetById: vi.fn() },
}));

vi.mock('../composition/applicationServices', () => ({
  applicationServices: {
    checkups: {},
    healthEvents: services.healthEvents,
    pets: services.pets,
    reminders: {},
  },
}));

const pet: Pet = {
  birthDate: '2021-04-03T00:00:00.000Z',
  hasPassport: false,
  id: 7,
  name: 'Miso',
  ownerId: 2,
  sex: Sex.FEMALE,
  size: PetSize.SMALL,
  type: PetType.CAT,
};

const events: HealthEvent[] = [
  {
    attachments: [],
    dose: null,
    expiresAt: null,
    id: 1,
    lotNumber: null,
    notes: 'Todo correcto.',
    occurredAt: '2024-03-10T12:00:00.000Z',
    petId: 7,
    provider: 'Clínica Huellas',
    result: 'Sin incidencias',
    source: 'OWNER',
    title: 'Revisión anual',
    type: 'GENERAL_CHECKUP',
    verification: 'OWNER_REPORTED',
  },
  {
    attachments: [{
      createdAt: '2025-05-01T10:00:00.000Z',
      fileName: 'vacuna.pdf',
      healthEventId: 2,
      id: 8,
      mimeType: 'application/pdf',
      petId: 7,
      sizeBytes: 1200,
    }],
    dose: '1 ml',
    expiresAt: '2026-05-01T12:00:00.000Z',
    id: 2,
    lotNumber: 'L-204',
    notes: null,
    occurredAt: '2025-05-01T12:00:00.000Z',
    petId: 7,
    provider: 'Centro veterinario',
    result: null,
    source: 'APPOINTMENT',
    title: 'Vacuna trivalente',
    type: 'VACCINATION',
    verification: 'VERIFIED',
  },
];

function renderView() {
  return render(
    <TestLanguageProvider>
      <MemoryRouter initialEntries={['/pets/7/health']}>
        <Routes><Route element={<PetRecordLayout />}><Route element={<HealthBookView />} path="/pets/:petId/health" /></Route></Routes>
      </MemoryRouter>
    </TestLanguageProvider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

beforeEach(() => {
  vi.resetAllMocks();
  services.healthEvents.listShares.mockResolvedValue([]);
  services.healthEvents.previewSummary.mockResolvedValue('<h2>Vacunas</h2>');
  services.healthEvents.list.mockResolvedValue(events);
  services.healthEvents.update.mockResolvedValue(events[0]);
  services.pets.getPetById.mockResolvedValue(pet);
});

describe('HealthBookView', () => {
  it('presents the pet health history as an accessible reverse chronology', async () => {
    const { container } = renderView();

    expect(await screen.findByText('Miso')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Perfil' })).toHaveAttribute('href', '/pets/7');

    const timeline = screen.getByRole('region', { name: 'Historial' });
    const entries = await within(timeline).findAllByRole('article');
    expect(entries).toHaveLength(2);
    fireEvent.click(within(entries[0]).getByRole('button', { name: 'Vacuna trivalente' }));
    fireEvent.click(within(entries[1]).getByRole('button', { name: 'Revisión anual' }));
    expect(entries[0]).toHaveTextContent('Vacuna trivalente');
    expect(entries[1]).toHaveTextContent('Revisión anual');
    expect(screen.getByText('2 eventos · 1 documento')).toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: /añadir evento/i });
    fireEvent.click(toggle);
    expect(screen.getByRole('heading', { name: 'Nuevo evento sanitario' })).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }));
    const periodFrom = screen.getByLabelText(/Desde/);
    const showDatePicker = vi.fn();
    Object.defineProperty(periodFrom, 'showPicker', { value: showDatePicker });
    fireEvent.click(periodFrom);
    expect(showDatePicker).toHaveBeenCalledOnce();

    await waitFor(async () => expectNoCriticalAccessibilityViolations(container));
  });

  it('names the event and keeps its documents until deletion is confirmed', async () => {
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: 'Revisión anual' }));
    const remove = screen.getByRole('button', { name: 'Eliminar evento' });
    remove.focus();
    fireEvent.click(remove);
    const dialog = screen.getByRole('dialog', { name: 'Revisión anual' });
    expect(dialog).toHaveAccessibleDescription(/documentos/);
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    fireEvent(dialog, new Event('cancel'));
    expect(remove).toHaveFocus();
    expect(services.healthEvents.delete).not.toHaveBeenCalled();
    fireEvent.click(remove);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Revisión anual' })).toBeNull());
    expect(services.healthEvents.delete).toHaveBeenCalledWith(events[0].id);
  });

  it('edits owner-reported events while keeping verified sources read-only', async () => {
    renderView();

    expect(await screen.findByText('Miso')).toBeInTheDocument();
    const timeline = screen.getByRole('region', { name: 'Historial' });
    const entries = await within(timeline).findAllByRole('article');

    fireEvent.click(within(entries[0]).getByRole('button', { name: 'Vacuna trivalente' }));
    fireEvent.click(within(entries[1]).getByRole('button', { name: 'Revisión anual' }));
    expect(entries[0]).toHaveTextContent('Solo lectura · Evento verificado');
    expect(within(entries[0]).queryByRole('button', { name: /editar/i })).not.toBeInTheDocument();

    fireEvent.click(within(entries[1]).getByRole('button', { name: /editar revisión anual/i }));
    expect(screen.getByRole('heading', { name: 'Editar evento sanitario' })).toBeInTheDocument();
    const titleInput = screen.getByLabelText('Título');
    expect(titleInput).toHaveFocus();
    expect(titleInput).toHaveValue('Revisión anual');

    fireEvent.change(titleInput, { target: { value: 'Revisión anual corregida' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(services.healthEvents.update).toHaveBeenCalledWith(1, expect.objectContaining({
      title: 'Revisión anual corregida',
      type: 'GENERAL_CHECKUP',
    })));
    expect(services.healthEvents.create).not.toHaveBeenCalled();
  });

  it('requires an explicit selection and never publishes on preview, cancellation or failure', async () => {
    localStorage.setItem('language', 'en');
    renderView();
    await screen.findByText('Revisión anual');
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    const review = screen.getByRole('button', { name: 'Preview link' });
    expect(review).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Download HTML' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Vaccines' }));
    fireEvent.change(screen.getByLabelText(/^From/), { target: { value: '2026-03-02' } });
    fireEvent.change(screen.getByLabelText(/^To /), { target: { value: '2026-03-01' } });
    expect(review).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^To /), { target: { value: '2026-03-03' } });
    fireEvent.click(review);
    expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTitle('Preview link')).toHaveAttribute('sandbox', '');
    expect(services.healthEvents.previewSummary).toHaveBeenCalledWith(7, { sections: ['vaccinations'], periodFrom: '2026-03-02', periodTo: '2026-03-03' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    services.healthEvents.previewSummary.mockRejectedValueOnce(new ClientError('REQUEST_FAILED'));
    fireEvent.click(review);
    expect(await screen.findByRole('alert')).toHaveTextContent('The summary could not be generated');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(services.healthEvents.createShare).not.toHaveBeenCalled();
  });

  it('offers revocation only for existing active links and never recovers tokens', async () => {
    localStorage.setItem('language', 'en');
    const expiresAt = new Date(Date.now() + 3600000).toISOString();
    services.healthEvents.listShares.mockResolvedValue([
      { id: 1, expiresAt, revokedAt: new Date().toISOString() },
      { id: 2, expiresAt: new Date(Date.now() - 1).toISOString() },
      { id: 3, expiresAt },
    ]);
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: /Share/ }));
    const revoke = await screen.findByRole('button', { name: 'Revoke link' });
    expect(screen.queryByRole('link', { name: /shared-health/ })).not.toBeInTheDocument();
    fireEvent.click(revoke);
    await waitFor(() => expect(revoke).not.toBeInTheDocument());
    expect(services.healthEvents.revokeShare).toHaveBeenCalledWith(3);
  });

  it('keeps the event open as its documents change', async () => {
    services.healthEvents.uploadDocument.mockResolvedValue({ ...events[1].attachments[0], healthEventId: 1, id: 9, fileName: 'control.pdf' });
    renderView();
    const toggle = await screen.findByRole('button', { name: 'Revisión anual' });
    fireEvent.click(toggle);
    const file = new File(['report'], 'control.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Adjuntar imagen o PDF'), { target: { files: [file] } });
    expect(await screen.findByRole('button', { name: 'control.pdf' })).toBeVisible();
    expect(screen.getByText('2 eventos · 2 documentos')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar control.pdf' }));
    await waitFor(() => expect(screen.queryByText('control.pdf')).not.toBeInTheDocument());
    expect(services.healthEvents.deleteDocument).toHaveBeenCalledWith(9);
    expect(screen.getByText('2 eventos · 1 documento')).toBeVisible();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(services.healthEvents.list).toHaveBeenCalledOnce();
  });

  it('filters years and totals independently of explicit sharing consent', async () => {
    renderView();
    const filter = await screen.findByLabelText('Filtrar historial por tipo de evento');
    fireEvent.change(filter, { target: { value: 'GENERAL_CHECKUP' } });
    expect(screen.getByText('1 evento · 0 documentos')).toBeInTheDocument();
    expect(screen.queryByText('2025')).not.toBeInTheDocument();
    expect(screen.queryByText('Vacuna trivalente')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }));
    expect(screen.getByText('El filtro del historial no se aplica al resumen.')).toBeVisible();
    expect(screen.getAllByRole('checkbox', { checked: false })).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Vista previa del enlace' })).toBeDisabled();
    fireEvent.change(filter, { target: { value: '' } });
    expect(screen.getByText('2 eventos · 1 documento')).toBeInTheDocument();
    expect(screen.getByText('2025')).toBeInTheDocument();
  });

  it('localizes health event labels, dates and summary controls', async () => {
    localStorage.setItem('language', 'en');
    renderView();

    expect(await screen.findByRole('heading', { name: 'Miso' })).toBeInTheDocument();
    const timeline = screen.getByRole('region', { name: 'History' });
    expect(within(await within(timeline).findByRole('article', { name: 'Vacuna trivalente' })).getByText('Vaccine')).toBeInTheDocument();
    expect(within(timeline).getByText(/1 May 2025/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Share' }));
    expect(screen.getByRole('heading', { name: 'Prepare summary' })).toBeInTheDocument();
  });
});

it('keeps an unfinished event and visible file validation when switching languages', async () => {
  renderView();
  await screen.findByText('Revisión anual');
  fireEvent.click(screen.getByRole('button', { name: /Añadir evento/ }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Control de Miso' } });
  fireEvent.click(screen.getByRole('button', { name: 'Revisión anual' }));
  const file = new File(['image'], 'grande.png', { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });
  fireEvent.change(screen.getAllByLabelText('Adjuntar imagen o PDF')[0], { target: { files: [file] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('El archivo supera el límite de 5 MB');

  switchLanguage('English');
  expect(screen.getByRole('alert')).toHaveTextContent('The file exceeds the 5 MB limit');
  expect(screen.getByLabelText('Title')).toHaveValue('Control de Miso');
  expect(screen.getByLabelText('Date')).toHaveAttribute('lang', 'en-GB');
  switchLanguage('Català');
  expect(screen.getByLabelText('Títol')).toHaveValue('Control de Miso');
  expect(screen.getByLabelText('Data')).toHaveAttribute('lang', 'ca-ES');
  expect(services.healthEvents.list).toHaveBeenCalledOnce();
  expect(services.pets.getPetById).toHaveBeenCalledOnce();
  expect(services.healthEvents.uploadDocument).not.toHaveBeenCalled();
});

it.each([
  ['download', 'The document could not be downloaded', "No s'ha pogut descarregar el document"],
  ['export', 'The summary could not be generated', "No s'ha pogut generar el resum"],
  ['revoke', 'The link could not be revoked', "No s'ha pogut revocar l'enllaç"],
] as const)('announces and translates %s failures without losing data', async (action, english, catalan) => {
  localStorage.setItem('language', 'en');
  const failure = new ClientError('REQUEST_FAILED');
  services.healthEvents.downloadDocument.mockRejectedValue(failure);
  services.healthEvents.exportSummary.mockRejectedValue(failure);
  services.healthEvents.revokeShare.mockRejectedValue(failure);
  services.healthEvents.createShare.mockResolvedValue({ id: 42, token: 'share-token', expiresAt: new Date(Date.now() + 3600000).toISOString() });
  renderView();
  await screen.findByText('Revisión anual');
  if (action === 'download') {
    fireEvent.click(screen.getByRole('button', { name: 'Vacuna trivalente' }));
    fireEvent.click(screen.getByRole('button', { name: 'vacuna.pdf' }));
  } else {
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Vaccines' }));
  }
  if (action === 'export') fireEvent.click(screen.getByRole('button', { name: 'Download HTML' }));
  if (action === 'revoke') {
    fireEvent.click(screen.getByRole('button', { name: 'Preview link' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create 24-hour link' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke link' }));
  }
  expect(await screen.findByRole('alert')).toHaveTextContent(english);
  switchLanguage('Català');
  expect(screen.getByRole('alert')).toHaveTextContent(catalan);
  if (action === 'revoke') expect(screen.getByRole('link', { name: /share-token/ })).toBeInTheDocument();
  expect(services.healthEvents.list).toHaveBeenCalledOnce();
});
