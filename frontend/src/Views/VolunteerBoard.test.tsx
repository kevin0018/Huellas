// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../modules/auth/infra/AuthService';
import { expectNoCriticalAccessibilityViolations } from '../test/accessibility';
import { switchLanguage, TestLanguageProvider } from '../test/language';
import VolunteerBoard from './VolunteerBoard';

const actions = vi.hoisted(() => ({
  list: vi.fn(),
  remove: vi.fn(),
  createConversation: vi.fn(),
  conversations: [] as { id: number; title: string | null; participants: { id: number }[] }[],
}));
vi.mock('../modules/posts/infra/ApiVolunteerPosts', () => ({
  ApiVolunteerPosts: class { list = actions.list; },
}));
vi.mock('../features/volunteering/postActions', () => ({ postActions: actions }));
vi.mock('../modules/chat/application/useChat', () => ({ useChat: () => actions }));

const owner = { id: 8, name: 'Vera', lastName: 'Luna', type: 'owner', email: 'vera@example.test' } as const;
const walk = {
  id: 31, title: 'Paseos tranquilos', content: 'Salgo por las tardes.', category: 'WALKING_EXERCISE',
  author: { id: 11, name: 'Alba', last_name: 'Solé' },
};
const visit = {
  id: 32, title: 'Visitas a gatos', content: 'Cuido gatos. '.repeat(24) + 'También hurones.', category: 'PET_SITTING',
  author: { id: owner.id, name: owner.name, last_name: owner.lastName },
};
const result = { items: [walk, visit], total: 2, page: 1, pageSize: 12 };

function ChatDestination() {
  const { search } = useLocation();
  return <p>{search}</p>;
}

function renderBoard() {
  return render(<TestLanguageProvider>
    <MemoryRouter initialEntries={['/volunteer-board']}>
      <Routes>
        <Route path="/volunteer-board" element={<VolunteerBoard />} />
        <Route path="/chat" element={<ChatDestination />} />
      </Routes>
    </MemoryRouter>
  </TestLanguageProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  actions.conversations.length = 0;
  actions.list.mockResolvedValue(result);
  AuthService.saveAuth('demo', { ...owner, roles: ['owner', 'volunteer'] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('searches names and complete descriptions without refetching and keeps edits across locales', async () => {
  const { container } = renderBoard();
  await screen.findByRole('article', { name: walk.title });
  expect(screen.getByRole('region', { name: 'Anuncios de voluntariado' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Publicar anuncio' })).toHaveAttribute('href', '/volunteer-home');
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: '  SOLE ' } });
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByText('Alba Solé')).toBeVisible();
  fireEvent.change(search, { target: { value: 'hurones' } });
  expect(screen.getByRole('article', { name: visit.title })).toBeVisible();
  expect(screen.queryByText(/También hurones/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Leer más' }));
  expect(screen.getByText(/También hurones/)).toBeVisible();
  switchLanguage('English');
  expect(search).toHaveValue('hurones');
  expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
  fireEvent.change(search, { target: { value: 'unmatched' } });
  expect(screen.getByText('No matching posts')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  switchLanguage('Català');
  expect(screen.getAllByRole('article')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Contacta' })).toHaveAccessibleDescription(walk.title);
  expect(actions.list).toHaveBeenCalledOnce();
  await expectNoCriticalAccessibilityViolations(container);
});

it('combines server filters and lets owners without publishing rights reach their profile', async () => {
  AuthService.saveAuth('demo', owner);
  actions.list.mockResolvedValueOnce({ ...result, items: [walk], total: 1 })
    .mockResolvedValueOnce({ ...result, items: [walk], total: 1 })
    .mockResolvedValueOnce({ ...result, items: [], total: 0 });
  renderBoard();
  await screen.findByRole('article');
  expect(screen.queryByRole('link', { name: 'Publicar anuncio' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Activar voluntariado' })).toHaveAttribute('href', '/user-profile');
  expect(screen.queryByRole('button', { name: 'Borrar' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Categoría' }), { target: { value: walk.category } });
  await screen.findByRole('article');
  expect(actions.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 12, category: walk.category });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Mis anuncios' }));
  expect(await screen.findByText('No hay anuncios disponibles')).toBeVisible();
  expect(actions.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 12, category: walk.category, authorId: owner.id });
});

it('never offers self-contact and only deletes a confirmed post by the current author', async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  renderBoard();
  const mine = within(await screen.findByRole('article', { name: visit.title }));
  expect(mine.queryByRole('button', { name: 'Contactar' })).not.toBeInTheDocument();
  const remove = mine.getByRole('button', { name: 'Borrar' });
  fireEvent.click(remove);
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription(visit.title);
  const cancel = screen.getByRole('button', { name: 'Cancelar' });
  expect(cancel).toHaveFocus();
  fireEvent.click(cancel);
  expect(actions.remove).not.toHaveBeenCalled();
  actions.list.mockResolvedValue({ ...result, items: [walk], total: 1 });
  fireEvent.click(remove);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar' }));
  await waitFor(() => expect(screen.queryByText(visit.title)).not.toBeInTheDocument());
  expect(actions.remove).toHaveBeenCalledOnce();
  expect(actions.remove).toHaveBeenCalledWith(visit.id);
  expect(actions.createConversation).not.toHaveBeenCalled();
});

it('reuses a private conversation for the offer and never opens a group with the same title', async () => {
  const title = 'Consulta sobre: ' + walk.title;
  const participants = [{ id: owner.id }, { id: walk.author.id }];
  actions.conversations.push(
    { id: 4, title: null, participants },
    { id: 1, title, participants: [...participants, { id: 12 }] },
    { id: 2, title: title + ' por la tarde', participants },
    { id: 3, title, participants },
  );
  renderBoard();
  fireEvent.click(await screen.findByRole('button', { name: 'Contactar' }));
  expect(await screen.findByText('?postId=31&with=11&conversationId=3')).toBeVisible();
  expect(actions.createConversation).not.toHaveBeenCalled();
});

it('opens a new conversation with the correct author from a later page after an empty search', async () => {
  actions.list.mockResolvedValueOnce({ ...result, items: [visit], total: 13 })
    .mockResolvedValueOnce({ ...result, items: [walk], total: 13, page: 2 });
  actions.createConversation.mockResolvedValue({ id: 42 });
  renderBoard();
  const search = await screen.findByRole('searchbox', { name: 'Buscar en esta página' });
  fireEvent.change(search, { target: { value: 'Alba' } });
  expect(screen.getByText('No hay coincidencias')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Contactar' }));
  expect(actions.list).toHaveBeenLastCalledWith({ page: 2, pageSize: 12 });
  expect(actions.createConversation).toHaveBeenCalledWith('Consulta sobre: ' + walk.title, [owner.id, walk.author.id]);
  expect(await screen.findByText('?postId=31&with=11&conversationId=42')).toBeVisible();
});
