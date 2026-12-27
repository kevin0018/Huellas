// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { AuthService } from './modules/auth/infra/AuthService';
import { Capability, type User } from './modules/auth/domain/User';

const owner: User = {
  id: 4, name: 'Ana', lastName: 'García', email: 'ana@example.com', type: 'owner',
  roles: ['owner'], capabilities: [Capability.MANAGE_PETS],
};
const pet = {
  id: 9, name: 'Miso', owner_id: 4, type: 'cat', birth_date: '2022-04-03',
  size: 'small', sex: 'female', has_passport: false,
};
const fetchMock = vi.fn<typeof fetch>();

function renderAt(path: string) {
  window.history.replaceState(null, '', path);
  return render(<BrowserRouter><App /></BrowserRouter>);
}

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('/auth/profile')) return Response.json({ user: owner });
    if (url.endsWith('/pets/9')) return Response.json(pet);
    if (url.endsWith('/pets/10')) return Response.json({ ...pet, id: 10, name: 'Lua' });
    if (/\/pets\/9\/(health-events|health-shares|procedures)$/.test(url)) return Response.json([]);
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('application route loading', () => {
  it.each([
    ['/login', 'Iniciar Sesión'],
    ['/terms', 'Términos y privacidad'],
    ['/reset-password', 'Recuperar contraseña'],
    ['/missing-route', 'Esta página no existe'],
  ])('renders a direct visit to %s', async (path, heading) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(window.location.pathname).toBe(path);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the navbar mounted when navigating between deferred public views', async () => {
    renderAt('/reset-password');
    await screen.findByRole('heading', { name: 'Recuperar contraseña' });
    const navigation = screen.getByRole('navigation', { name: 'Navegación principal' });
    // The real navbar has a switcher for desktop and another for mobile.
    fireEvent.click(screen.getAllByRole('button', { name: 'Cambiar idioma' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    fireEvent.click(screen.getByRole('link', { name: 'Back to sign in' }));
    expect(await screen.findByRole('heading', { name: 'Log In' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBe(navigation);
    expect(window.location.pathname).toBe('/login');
    expect(localStorage.getItem('language')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('links to About from the terms footer and omits the footer on About and sign-in', async () => {
    renderAt('/terms');
    await screen.findByRole('heading', { name: 'Términos y privacidad' });
    const footer = screen.getByRole('contentinfo');

    fireEvent.click(within(footer).getByRole('link', { name: 'Sobre Nosotros' }));
    await screen.findByRole('heading', { name: 'Más tiempo juntos. Más cuidado.' });
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Iniciar Sesión' }));
    await screen.findByRole('heading', { name: 'Iniciar Sesión' });
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  it('restores a private deep route and locale after remounting at the same URL', async () => {
    AuthService.saveAuth('token', owner);
    localStorage.setItem('language', 'ca');
    const first = renderAt('/pets/9?source=bookmark');
    expect(await screen.findByRole('heading', { name: 'Miso' })).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cartilla' })).toHaveAttribute('href', '/pets/9/health');
    first.unmount();

    render(<BrowserRouter><App /></BrowserRouter>);
    expect(await screen.findByRole('heading', { name: 'Miso' })).toBeInTheDocument();
    expect(window.location.pathname + window.location.search).toBe('/pets/9?source=bookmark');
    expect(document.documentElement.lang).toBe('ca');
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/profile'))).toHaveLength(2);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/pets/9'))).toHaveLength(2);
  });

  it('redirects anonymous deep links to login before loading private data', async () => {
    renderAt('/pets/9/health?tab=documents');
    expect(await screen.findByRole('heading', { name: 'Iniciar Sesión' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    expect(window.history.state.usr).toEqual({ returnTo: '/pets/9/health?tab=documents' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses validated capabilities before opening a deferred pet view', async () => {
    AuthService.saveAuth('token', owner);
    // Each request consumes its own response body.
    fetchMock.mockImplementation(async () => Response.json({ user: {
      ...owner, type: 'volunteer', roles: ['volunteer'], capabilities: [Capability.USE_CHAT],
    } }));
    renderAt('/pets/9');
    expect(await screen.findByRole('heading', { name: 'Tu perfil' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/user-profile');
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Miso' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.every(([url]) => String(url).endsWith('/auth/profile'))).toBe(true);
  });
});

describe('persistent pet records', () => {
  beforeEach(() => AuthService.saveAuth('token', owner));

  it('keeps the same portrait, links and session while swapping just the record panel', async () => {
    const { container } = renderAt('/procedures-view/9');
    await screen.findByText('Todavía no hay cuidados preventivos');
    const portrait = container.querySelector('.book-reader');
    const plan = screen.getByRole('link', { name: 'Prevención' });
    expect(portrait).toBeInTheDocument();
    expect(plan).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('link', { name: 'Cartilla' }));
    await screen.findByRole('heading', { name: 'Historial' });
    fireEvent.click(screen.getByRole('link', { name: 'Perfil' }));
    await screen.findByRole('heading', { name: 'Datos básicos' });
    fireEvent.click(plan);
    await screen.findByText('Todavía no hay cuidados preventivos');
    expect(window.location.pathname).toBe('/procedures-view/9');
    expect(screen.getByRole('link', { name: 'Prevención' })).toBe(plan);
    expect(container.querySelector('.book-reader')).toBe(portrait);
    for (const route of ['/auth/profile', '/pets/9', '/pets/9/procedures', '/pets/9/health-events']) {
      expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith(route))).toHaveLength(1);
    }
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  it('refreshes both panels after recording a checkup without reloading the pet', async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
    const procedure = { id: 21, name: 'Revisión dental', recurrenceDays: 365, status: 'MISSING' };
    let saved = false;
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/auth/profile')) return Response.json({ user: owner });
      if (url.endsWith('/pets/9')) return Response.json(pet);
      if (url.endsWith('/pets/9/health-shares')) return Response.json([]);
      if (url.endsWith('/pets/9/health-events')) return Response.json(saved ? [{
        id: 25, petId: 9, title: procedure.name, occurredAt: '2026-02-01T12:00:00Z',
        source: 'LEGACY_CHECKUP', type: 'GENERAL_CHECKUP', attachments: [],
      }] : []);
      if (url.endsWith('/pets/9/procedures')) return Response.json([
        { ...procedure, status: saved ? 'DONE' : 'MISSING' },
      ]);
      if (url.endsWith('/pets/9/checkup') && init?.method === 'POST') {
        const payload = JSON.parse(String(init.body));
        expect(payload).toEqual({ procedureId: 21, date: '2026-02-01', notes: 'Control' });
        saved = true;
        return Response.json({ ...payload, id: 12, petId: 9 });
      }
      throw new Error('Unexpected request');
    });
    renderAt('/pets/9/health');
    await screen.findByRole('heading', { name: 'Historial' });
    fireEvent.click(screen.getByRole('link', { name: 'Prevención' }));
    fireEvent.click(await screen.findByRole('button', { name: /Registrar realización/ }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Fecha de realización'), { target: { value: '2026-02-01' } });
    fireEvent.change(dialog.getByLabelText(/Notas/), { target: { value: 'Control' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByRole('button', { name: 'Al día: 1' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('link', { name: 'Cartilla' }));
    await screen.findByRole('heading', { name: procedure.name });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/pets/9'))).toHaveLength(1);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/health-events'))).toHaveLength(2);
  });

  it('replaces the full identity for another pet and drops the record on sign-out in another tab', async () => {
    renderAt('/pets/9');
    await screen.findByRole('heading', { name: 'Miso' });
    window.history.pushState(null, '', '/pets/10');
    fireEvent(window, new PopStateEvent('popstate'));
    await screen.findByRole('heading', { name: 'Lua' });
    expect(screen.queryByText('Miso')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prevención' })).toHaveAttribute('href', '/procedures-view/10');
    localStorage.clear();
    fireEvent(window, new Event('storage'));
    await screen.findByRole('heading', { name: 'Iniciar Sesión' });
    expect(screen.queryByText('Lua')).not.toBeInTheDocument();
  });

  it('ignores a late identity response for a pet the owner has already left', async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>(resolve => { finish = resolve; });
    fetchMock.mockImplementationOnce(async () => Response.json({ user: owner })).mockImplementationOnce(() => pending);
    renderAt('/pets/9/health');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    window.history.pushState(null, '', '/pets/10');
    fireEvent(window, new PopStateEvent('popstate'));
    await screen.findByRole('heading', { name: 'Lua' });
    await act(async () => { finish(Response.json(pet)); await pending; });
    expect(screen.getByRole('heading', { name: 'Lua' })).toBeInTheDocument();
    expect(screen.queryByText('Miso')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/pets/9/'))).toBe(false);
  });

  it('hides the entire record when a panel no longer belongs to the owner', async () => {
    fetchMock.mockImplementationOnce(async () => Response.json({ user: owner }))
      .mockImplementationOnce(async () => Response.json(pet))
      .mockImplementationOnce(async () => Response.json({ error: 'Access denied' }, { status: 403 }));
    renderAt('/procedures-view/9');
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta ficha no está disponible');
    expect(screen.queryByText('Access denied')).not.toBeInTheDocument();
    expect(screen.queryByText('Miso')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cartilla' })).not.toBeInTheDocument();
  });

  it.each([
    ['es', 'Esta ficha no está disponible'],
    ['ca', 'Aquesta fitxa no està disponible'],
    ['en', 'This pet record is unavailable'],
  ])('localizes a missing pet without requesting private panels in %s', async (language, message) => {
    localStorage.setItem('language', language);
    fetchMock.mockImplementationOnce(async () => Response.json({ user: owner }))
      .mockImplementationOnce(async () => Response.json({ error: 'Resource not found' }, { status: 404 }));
    renderAt('/pets/9/health');
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByText('Resource not found')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Compartir|Comparteix|Share)/ })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
