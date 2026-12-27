// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChatView from './chatView';
import LanguageProvider from '../i18n/LanguageProvider';

const mocks = vi.hoisted(() => ({
  selectConversation: vi.fn(),
  unread: 1,
  empty: false,
}));

vi.mock('../modules/auth/infra/AuthService', () => ({
  AuthService: { getUser: () => ({ id: 1 }) },
}));
vi.mock('../modules/chat/application/useChat', () => ({
  useChat: () => ({
    conversations: mocks.empty ? [] : [{
      id: 7,
      title: 'Consulta sobre: Paseo de Nala',
      participants: [
        { id: 1, name: 'Kevin', lastName: 'Tutor' },
        { id: 2, name: 'Marta', lastName: 'Voluntaria' },
      ],
      unreadCount: mocks.unread,
      isArchived: false,
    }],
    selectedConversation: null,
    messages: [],
    loading: false,
    error: null,
    selectConversation: mocks.selectConversation,
    sendMessage: vi.fn(),
    setError: vi.fn(),
  }),
}));

describe('ChatView', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.unread = 1;
    mocks.empty = false;
    mocks.selectConversation.mockReset().mockResolvedValue(undefined);
  });

  afterEach(cleanup);

  function renderChat() {
    return render(
      <MemoryRouter>
        <LanguageProvider>
          <ChatView />
        </LanguageProvider>
      </MemoryRouter>,
    );
  }

  it('only renders a badge for unread messages, with the full count in its accessible name', () => {
    mocks.unread = 0;
    const read = renderChat();
    expect(read.container.querySelector('.conversation-unread')).toBeNull();
    expect(screen.getByRole('button', { name: /^Marta Voluntaria Consulta/ })).toBeTruthy();
    read.unmount();
    mocks.unread = 123;
    renderChat();
    expect(screen.getByRole('button', { name: /123 mensajes sin leer/ })).toBeTruthy();
    expect(screen.getByText('99+')).toBeTruthy();
  });

  it('offers no conversation actions for an empty inbox', () => {
    mocks.empty = true;
    renderChat();
    expect(screen.getByText('No hay conversaciones')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('switches from the conversation list to the thread on narrow layouts', async () => {
    renderChat();

    const sidebar = screen.getByRole('complementary', { name: 'Conversaciones' });
    const thread = screen.getByRole('region', { name: 'Conversación activa' });

    expect(screen.queryByRole('button', { name: 'Atrás' })).toBeNull();
    expect(sidebar.getAttribute('data-mobile-hidden')).toBe('false');
    expect(thread.getAttribute('data-mobile-hidden')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Consulta sobre: Paseo de Nala/i }));

    await waitFor(() => expect(mocks.selectConversation).toHaveBeenCalledTimes(1));
    expect(sidebar.getAttribute('data-mobile-hidden')).toBe('true');
    expect(thread.getAttribute('data-mobile-hidden')).toBe('false');
  });

  it('updates the workspace chrome when the selected language changes', () => {
    localStorage.setItem('language', 'en');

    renderChat();

    expect(screen.getByRole('heading', { name: 'Messages' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Conversations' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Active conversation' })).toBeTruthy();
  });
});
