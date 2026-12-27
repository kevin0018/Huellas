import { messageFromError, translateMessage, type LocalizedMessage } from '../../../i18n/message';
import { useTranslation } from '../../../i18n/hooks/hook';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { ConversationListItem, Message, Conversation } from '../domain/Conversation';
import { ApiChatRepository } from '../infra/ApiChatRepository';
import { socketService } from '../infra/SocketService';
import { GetConversationsQueryHandler } from '../application/queries/GetConversationsQueryHandler';
import { GetMessagesQueryHandler } from '../application/queries/GetMessagesQueryHandler';
import { CreateConversationCommandHandler } from '../application/commands/CreateConversationCommandHandler';
import { SendMessageCommandHandler } from '../application/commands/SendMessageCommandHandler';
import { GetConversationsQuery } from '../application/queries/GetConversationsQuery';
import { GetMessagesQuery } from '../application/queries/GetMessagesQuery';
import { CreateConversationCommand } from '../application/commands/CreateConversationCommand';
import { SendMessageCommand } from '../application/commands/SendMessageCommand';

const pageSize = 50;

function mergeMessages(existing: Message[], incoming: Message[]) {
  const unique = new Map([...incoming, ...existing].map(message => [message.id, message]));
  return Array.from(unique.values()).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id);
}

export function useChat() {
  const { translate } = useTranslation();
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LocalizedMessage | null>(null);

  const activeId = useRef<number | null>(null);
  const lastAcknowledgement = useRef<number | null>(null);
  const listRequest = useRef(0);
  const threadRequest = useRef(0);
  const [loadingThread, setLoadingThread] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);

  // Initialize handlers
  const repository = useMemo(() => new ApiChatRepository(), []);
  const getConversationsHandler = useMemo(
    () => new GetConversationsQueryHandler(repository), 
    [repository]
  );
  const getMessagesHandler = useMemo(
    () => new GetMessagesQueryHandler(repository), 
    [repository]
  );
  const createConversationHandler = useMemo(
    () => new CreateConversationCommandHandler(repository), 
    [repository]
  );
  const sendMessageHandler = useMemo(
    () => new SendMessageCommandHandler(repository), 
    [repository]
  );

  const loadConversations = useCallback(async () => {
    const request = ++listRequest.current;
    try {
      const result = await getConversationsHandler.handle(new GetConversationsQuery());
      if (request === listRequest.current) setConversations(result);
    } catch (err) {
      if (request === listRequest.current) setError(messageFromError(err, 'loadConversationsError'));
    } finally {
      if (request === listRequest.current) setLoading(false);
    }
  }, [getConversationsHandler]);

  const loadMessages = useCallback(async (conversationId: number, before?: number) => {
    const request = ++threadRequest.current;
    const setPending = before ? setLoadingOlder : setLoadingThread;
    try {
      setPending(true);
      setError(null);
      const page = await getMessagesHandler.handle(new GetMessagesQuery(conversationId, before));
      if (request !== threadRequest.current) return;
      setMessages(previous => mergeMessages(previous, page.filter(item => item.conversationId === conversationId)));
      setHasOlder(page.length === pageSize);
    } catch (err) {
      if (request === threadRequest.current) setError(messageFromError(err, 'loadMessagesError'));
    } finally {
      if (request === threadRequest.current) setPending(false);
    }
  }, [getMessagesHandler]);

  // Create a new conversation
  const createConversation = async (title: string, participantIds: number[]) => {
    try {
      setLoading(true);
      setError(null);
      const conversation = await createConversationHandler.handle(
        new CreateConversationCommand(title, participantIds)
      );
      await loadConversations(); // Refresh conversations list
      return conversation;
    } catch (err) {
      console.error('[useChat] ❌ Error creating conversation:', err);
      setError(messageFromError(err, 'chatStartError'));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Send a message
  const sendMessage = async (conversationId: number, content: string) => {
    try {
      setError(null);
      
      // Send via API only - the backend will handle Socket.IO notifications
      const message = await sendMessageHandler.handle(
        new SendMessageCommand(conversationId, content)
      );
      
      if (activeId.current === conversationId) setMessages(prev => mergeMessages(prev, [message]));

      // Refresh conversations to update last message
      await loadConversations();
      
      return message;
    } catch (err) {
      setError(messageFromError(err, 'sendMessageError'));
      throw err;
    }
  };

  // Select a conversation and load its messages
  const selectConversation = useCallback(async (conversation: ConversationListItem) => {
    activeId.current = conversation.id;
    setMessages([]);
    setHasOlder(false);
    setLoadingOlder(false);
    setSelectedConversation({
      id: conversation.id,
      title: conversation.title,
      participants: conversation.participants,
      isArchived: conversation.isArchived,
      createdAt: '', // Will be loaded from full conversation if needed
      updatedAt: '', // Will be loaded from full conversation if needed
    });
    await loadMessages(conversation.id);
  }, [loadMessages]);

  const acknowledge = useCallback((messageId: number) => {
    // The PUT response and the personal socket can confirm the same read.
    if (lastAcknowledgement.current === messageId) return;
    lastAcknowledgement.current = messageId;
    setMessages(previous => {
      const until = previous.findIndex(message => message.id === messageId);
      return until < 0 ? previous : previous.map((message, index) => index <= until ? { ...message, isRead: true } : message);
    });
    void loadConversations();
  }, [loadConversations]);

  const markAsRead = useCallback(async (messageId: number) => {
    try {
      await repository.markMessageAsRead(messageId);
      acknowledge(messageId);
      return true;
    } catch (err) {
      setError(messageFromError(err, 'markMessageReadError'));
      return false;
    }
  }, [acknowledge, repository]);

  // Archive conversation
  const archiveConversation = async (conversationId: number) => {
    try {
      await repository.archiveConversation(conversationId);
      await loadConversations(); // Refresh conversations list
    } catch (err) {
      setError(messageFromError(err, 'archiveConversationError'));
      throw err;
    }
  };

  // Load conversations on mount
  useEffect(() => {
    setLoading(true);
    void loadConversations();
  }, [loadConversations]);

  // Socket.IO integration
  useEffect(() => {
    // Connect to socket when component mounts
    socketService.connect();

    // Listen for new messages
    const handleNewMessage = (message: unknown) => {
      const msg = message as Message;
      
      if (activeId.current === msg.conversationId) setMessages(previous => mergeMessages(previous, [msg]));
      void loadConversations();
    };

    const handleMessageRead = (data: unknown) => {
      acknowledge((data as { messageId: number }).messageId);
    };

    // Listen for conversation updates
    const handleConversationUpdated = () => {
      loadConversations();
    };

    socketService.addEventListener('new-message', handleNewMessage);
    socketService.addEventListener('message-read', handleMessageRead);
    socketService.addEventListener('conversation-updated', handleConversationUpdated);

    // Cleanup on unmount
    return () => {
      socketService.removeEventListener('new-message', handleNewMessage);
      socketService.removeEventListener('message-read', handleMessageRead);
      socketService.removeEventListener('conversation-updated', handleConversationUpdated);
    };
  }, [acknowledge, loadConversations]);

  // Join/leave conversation rooms when selected conversation changes
  useEffect(() => {
    if (selectedConversation) {
      socketService.joinConversation(selectedConversation.id);
      
      return () => {
        socketService.leaveConversation(selectedConversation.id);
      };
    }
  }, [selectedConversation]);

  return {
    // State
    conversations,
    selectedConversation,
    messages,
    loadingThread,
    loadingOlder,
    hasOlder,
    loading,
    error: translateMessage(error, translate),
    
    // Actions
    loadConversations,
    loadMessages,
    createConversation,
    sendMessage,
    selectConversation,
    markAsRead,
    archiveConversation,
    
    // Utilities
    setError, // For clearing errors
  };
}
