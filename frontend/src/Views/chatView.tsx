import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useChat } from '../modules/chat/application/useChat';
import { AuthService } from '../modules/auth/infra/AuthService';
import type { ConversationListItem, Message } from '../modules/chat/domain/Conversation';
import { useTranslation } from '../i18n/hooks/hook';
import { localeByLanguage } from '../i18n/locale';
import { ArrowLeftIcon } from '../Components/GoBackButton';
import Tinta from '../shared/ui/Tinta';
import '../Styles/messages.css';

function otherPeople(participants: ConversationListItem['participants'], userId?: number) {
  return participants.filter(person => person.id !== userId)
    .map(person => [person.name, person.lastName].filter(Boolean).join(' ')).filter(Boolean).join(', ');
}

function ConversationRow({ item, selected, userId, onSelect }: {
  item: ConversationListItem;
  selected: boolean;
  userId?: number;
  onSelect: () => void;
}) {
  const { translate } = useTranslation();
  const title = item.title || translate('untitled');
  const unread = item.unreadCount;
  return (
    <button className="ui-conversation" type="button" aria-pressed={selected} onClick={onSelect}>
      <span className="conversation-name">{otherPeople(item.participants, userId) || translate('noParticipants')}</span>
      {unread > 0 && <span className="conversation-unread">
        <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
        <span className="sr-only">{translate(unread === 1 ? 'chatUnreadOne' : 'chatUnreadMany', { count: unread })}</span>
      </span>}
      <span className="conversation-subject" title={title}>{title}</span>
      {item.lastMessage && <span className="conversation-preview">{item.lastMessage.content}</span>}
      {item.isArchived && <span className="conversation-archive">{translate('archivedChat')}</span>}
    </button>
  );
}

type Chat = ReturnType<typeof useChat>;
type HistoryProps = Pick<Chat, 'messages' | 'hasOlder' | 'loadingOlder' | 'loadingThread' | 'loadMessages' | 'markAsRead'> & {
  userId?: number;
  threadId: number;
  visible: boolean;
};

function ChatHistory({ messages, userId, threadId, visible, hasOlder, loadingOlder, loadingThread, loadMessages, markAsRead }: HistoryProps) {
  const { translate, currentLanguage } = useTranslation();
  const history = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const size = useRef({ width: 0, height: 0 });
  const anchor = useRef<{ id: number; top: number } | null>(null);
  const confirmed = useRef<number | null>(null);
  const [away, setAway] = useState(false);
  const [newMessages, setNewMessages] = useState(false);
  const last = messages.at(-1);
  const previousLast = useRef<number | undefined>(undefined);
  const locale = localeByLanguage[currentLanguage];
  const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const calendar = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const readVisible = useCallback(() => {
    if (!pinned.current || !userId || document.hidden || !history.current?.clientHeight || loadingThread) return;
    const incoming = [...messages].reverse().find(item => item.senderId !== userId);
    if (!incoming || incoming.isRead || incoming.id === confirmed.current) return;
    confirmed.current = incoming.id;
    void markAsRead(incoming.id).then(success => {
      if (!success && confirmed.current === incoming.id) confirmed.current = null;
    });
  }, [messages, userId, markAsRead, loadingThread]);

  const jump = useCallback(() => {
    const node = history.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
    pinned.current = true;
    setAway(false);
    setNewMessages(false);
    readVisible();
  }, [readVisible]);

  useLayoutEffect(() => {
    const node = history.current;
    if (!node || !node.clientHeight) return;
    if (anchor.current && !loadingOlder) {
      const row = node.querySelector<HTMLElement>(`[data-message="${anchor.current.id}"]`);
      if (row) node.scrollTop += row.getBoundingClientRect().top - anchor.current.top;
      anchor.current = null;
    }
    if (pinned.current) jump();
    else if (last && last.id !== previousLast.current) {
      if (last.senderId === userId) jump();
      else setNewMessages(true);
    }
    previousLast.current = last?.id;
  }, [jump, last, userId, loadingOlder, visible]);

  useEffect(() => {
    const node = history.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      size.current = { width: node.clientWidth, height: node.clientHeight };
      if (pinned.current && node.clientHeight) jump();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', readVisible);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', readVisible);
    };
  }, [jump, readVisible]);

  function trackPosition() {
    const node = history.current;
    if (!node || !node.clientHeight) return;
    // A reflow can dispatch scroll before ResizeObserver restores the bottom.
    if (pinned.current && (node.clientHeight !== size.current.height || node.clientWidth !== size.current.width)) return;
    pinned.current = node.scrollHeight - node.clientHeight - node.scrollTop < 24;
    setAway(!pinned.current);
    if (pinned.current) { setNewMessages(false); readVisible(); }
  }

  function earlier() {
    const first = messages[0];
    const row = history.current?.querySelector<HTMLElement>('[data-message]');
    if (!row || !first || loadingOlder) return;
    anchor.current = { id: first.id, top: row.getBoundingClientRect().top };
    void loadMessages(threadId, first.id);
  }

  let previousDay = '';
  return (
    <div className="chat-log">
      <div className="chat-thread__messages" ref={history} onScroll={trackPosition} role="log"
        aria-label={translate('chatHistory')} aria-live={visible ? 'polite' : 'off'} tabIndex={0}>
        {hasOlder && <button className="chat-earlier" type="button" disabled={loadingOlder} onClick={earlier}>
          {translate(loadingOlder ? 'loadingMessages' : 'olderMessages')}
        </button>}
        {!messages.length && <p className="chat-empty">{translate(loadingThread ? 'loadingMessages' : 'noMessagesYet')}</p>}
        {messages.map((message: Message) => {
          const sent = new Date(message.createdAt);
          const day = sent.toDateString();
          const showDay = day !== previousDay;
          previousDay = day;
          return <div key={message.id} data-message={message.id}>
            {showDay && <p className="chat-day">{day === today.toDateString() ? translate('chatToday')
              : day === yesterday.toDateString() ? translate('chatYesterday') : calendar.format(sent)}</p>}
            <div className={message.senderId === userId ? 'ui-chat-bubble--own' : 'ui-chat-bubble--other'}>
              <p>{message.content}</p>
              <time dateTime={message.createdAt}>{clock.format(sent)}</time>
            </div>
          </div>;
        })}
      </div>
      {away && <button type="button" className="chat-latest" onClick={jump}>
        <span aria-hidden="true">↓ </span>{translate(newMessages ? 'newChatMessages' : 'latestMessages')}
      </button>}
    </div>
  );
}

export default function ChatView() {
  const { translate } = useTranslation();
  const [params] = useSearchParams();
  const chat = useChat();
  const { conversations, selectedConversation: selected, loading, error, selectConversation } = chat;
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [sending, setSending] = useState(false);
  const [mobileThread, setMobileThread] = useState(false);
  const opened = useRef<string | null>(null);
  const page = useRef<HTMLElement>(null);
  const backToList = useRef<HTMLButtonElement>(null);
  const userId = AuthService.getUser()?.id;
  const draft = selected ? drafts[selected.id] ?? '' : '';

  useLayoutEffect(() => {
    // On small screens the previous focus target disappears with its pane.
    // On desktop the hidden back button leaves focus on the conversation row.
    if (mobileThread) backToList.current?.focus({ preventScroll: true });
    else page.current?.querySelector<HTMLButtonElement>('.ui-conversation[aria-pressed="true"]')?.focus();
  }, [mobileThread]);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function resize() {
      if (viewport?.scale === 1) page.current?.style.setProperty('--chat-height', `${viewport.height}px`);
    }
    resize();
    viewport.addEventListener('resize', resize);
    return () => viewport.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    const key = params.toString();
    if (opened.current === key || !key) return;
    const id = Number(params.get('conversationId'));
    const other = Number(params.get('with'));
    const match = id ? conversations.find(item => item.id === id)
      : params.has('postId') && other && conversations.filter(item => item.participants.some(person => person.id === other))
        .sort((a, b) => b.id - a.id)[0];
    if (!match) return;
    opened.current = key;
    setMobileThread(true);
    void selectConversation(match);
  }, [params, conversations, selectConversation]);

  function open(item: ConversationListItem) {
    setMobileThread(true);
    if (selected?.id !== item.id || error) void selectConversation(item);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!selected || !draft.trim() || sending) return;
    setSending(true);
    try {
      await chat.sendMessage(selected.id, draft.trim());
      setDrafts(previous => ({ ...previous, [selected.id]: '' }));
    } catch {
      // The hook exposes the localized error. Keep this thread's draft for retry.
    } finally { setSending(false); }
  }

  return (
    <main className="chat-page" ref={page}>
      <div className="chat-shell">
        {error && <div className="chat-error" role="alert">
          {error}
          <button type="button" onClick={() => chat.setError(null)} aria-label={translate('closeError')}>×</button>
        </div>}
        <div className="chat-workspace">
          <aside className="chat-sidebar" aria-label={translate('conversations')} data-mobile-hidden={mobileThread}>
            <header className="chat-sidebar__header">
              <h1>{translate('messagesTitle')}</h1>
              <span>{conversations.length}</span>
            </header>
            <div className="chat-conversation-list">
              {!conversations.length && <p className="chat-empty">{translate(loading ? 'loadingConversations' : 'noConversations')}</p>}
              {conversations.map(item => <ConversationRow key={item.id} item={item} userId={userId}
                selected={selected?.id === item.id} onSelect={() => open(item)} />)}
            </div>
          </aside>

          <section className="chat-thread" aria-label={translate('activeConversation')} data-mobile-hidden={!mobileThread}>
            {selected ? <>
              <header className="chat-thread__header">
                <button ref={backToList} type="button" className="chat-mobile-back" aria-label={translate('conversations')}
                  onClick={() => setMobileThread(false)}><ArrowLeftIcon /></button>
                <div className="chat-thread__identity">
                  <h2>{otherPeople(selected.participants, userId) || translate('noParticipants')}</h2>
                  <p title={selected.title}>{selected.title || translate('untitled')}</p>
                </div>
              </header>
              <ChatHistory key={selected.id} {...chat} userId={userId} threadId={selected.id} visible={mobileThread} />
              <form className="chat-thread__composer" onSubmit={send}>
                <input type="text" value={draft} maxLength={5000} readOnly={sending}
                  onChange={event => setDrafts({ ...drafts, [selected.id]: event.currentTarget.value })}
                  placeholder={translate('messagePlaceholder')} aria-label={translate('message')} />
                <button type="submit" className="ui-button" disabled={!draft.trim() || sending || chat.loadingThread}>
                  {translate('send')}
                </button>
              </form>
            </> : <div className="chat-welcome">
              <Tinta />
              <p>{translate('selectConversation')}</p>
            </div>}
          </section>
        </div>
      </div>
    </main>
  );
}
