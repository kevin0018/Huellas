import { describe, it, expect, beforeEach } from 'vitest';
import { MessageType } from '@prisma/client';
import { GetMessagesQuery } from '../../../app/queries/GetMessagesQuery.js';
import { GetMessagesQueryHandler } from '../../../app/queries/GetMessagesQueryHandler.js';
import { MemoryMessageRepository } from '../../../infra/repositories/MemoryMessageRepository.js';
import { MemoryConversationRepository } from '../../../infra/repositories/MemoryConversationRepository.js';
import { Message } from '../../../domain/entities/Message.js';
import { Conversation } from '../../../domain/entities/Conversation.js';

describe('GetMessagesQueryHandler', () => {
  let handler: GetMessagesQueryHandler;
  let messageRepository: MemoryMessageRepository;
  let conversationRepository: MemoryConversationRepository;

  beforeEach(() => {
    messageRepository = new MemoryMessageRepository();
    conversationRepository = new MemoryConversationRepository();
    handler = new GetMessagesQueryHandler(messageRepository, conversationRepository);
  });

  describe('handle', () => {
    it('should return messages for a conversation', async () => {
      // Arrange
      const conversation = await conversationRepository.create(
        Conversation.create('Test Chat', 1, [1, 2])
      );
      
      const msg1 = await messageRepository.save(
        Message.create(conversation.id, 1, 'Hello', MessageType.TEXT)
      );
      const msg2 = await messageRepository.save(
        Message.create(conversation.id, 2, 'Hi there', MessageType.TEXT)
      );
      
      // Message in different conversation
      await messageRepository.save(
        Message.create(999, 1, 'Other message', MessageType.TEXT)
      );

      const query: GetMessagesQuery = {
        conversationId: conversation.id,
        userId: 1,
        limit: 10,
        offset: 0
      };

      // Act
      const result = await handler.handle(query);

      // Assert
      expect(result).toHaveLength(2);
      expect(result.map(m => m.id)).toContain(msg1.id);
      expect(result.map(m => m.id)).toContain(msg2.id);
    });

    it('should return messages sorted by creation date ascending', async () => {
      // Arrange
      const conversation = await conversationRepository.create(
        Conversation.create('Test Chat', 1, [1, 2])
      );
      
      const msg1 = await messageRepository.save(
        Message.create(conversation.id, 1, 'First', MessageType.TEXT)
      );
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const msg2 = await messageRepository.save(
        Message.create(conversation.id, 2, 'Second', MessageType.TEXT)
      );

      const query: GetMessagesQuery = {
        conversationId: conversation.id,
        userId: 1,
        limit: 10,
        offset: 0
      };

      // Act
      const result = await handler.handle(query);

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(msg1.id); // Older message first
      expect(result[1].id).toBe(msg2.id); // Newer message last (natural chat flow)
    });

    it('should return empty array when conversation has no messages', async () => {
      // Arrange
      const conversation = await conversationRepository.create(
        Conversation.create('Empty Chat', 1, [1, 2])
      );

      const query: GetMessagesQuery = {
        conversationId: conversation.id,
        userId: 1,
        limit: 10,
        offset: 0
      };

      // Act
      const result = await handler.handle(query);

      // Assert
      expect(result).toHaveLength(0);
    });

    it('should apply pagination correctly', async () => {
      // Arrange
      const conversation = await conversationRepository.create(
        Conversation.create('Test Chat', 1, [1, 2])
      );
      
      // Create 5 messages
      for (let i = 1; i <= 5; i++) {
        await messageRepository.save(
          Message.create(conversation.id, 1, `Message ${i}`, MessageType.TEXT)
        );
      }

      const query: GetMessagesQuery = {
        conversationId: conversation.id,
        userId: 1,
        limit: 2,
        offset: 1
      };

      // Act
      const result = await handler.handle(query);

      // Assert
      expect(result).toHaveLength(2);
    });

    it('should include message details', async () => {
      // Arrange
      const conversation = await conversationRepository.create(
        Conversation.create('Test Chat', 1, [1, 2])
      );
      
      const message = await messageRepository.save(
        Message.create(conversation.id, 1, 'Test message', MessageType.TEXT)
      );

      const query: GetMessagesQuery = {
        conversationId: conversation.id,
        userId: 1,
        limit: 10,
        offset: 0
      };

      // Act
      const result = await handler.handle(query);

      // Assert
      expect(result).toHaveLength(1);
      const msg = result[0];
      expect(msg.id).toBe(message.id);
      expect(msg.content).toBe('Test message');
      expect(msg.senderId).toBe(1);
      expect(msg.type).toBe(MessageType.TEXT);
      expect(msg.conversationId).toBe(conversation.id);
    });

    it('should reject a user who is not a conversation participant', async () => {
      const conversation = await conversationRepository.create(
        Conversation.create('Private Chat', 1, [1, 2])
      );

      await expect(handler.handle({
        conversationId: conversation.id,
        userId: 99,
      })).rejects.toThrow('Conversation not found');
    });
  });
});

it('pages backwards by creation time and id without returning messages from another conversation', async () => {
  const conversations = new MemoryConversationRepository();
  const messages = new MemoryMessageRepository(conversations);
  const handler = new GetMessagesQueryHandler(messages, conversations);
  const first = await conversations.create(Conversation.create('A', 1, [1, 2]));
  const second = await conversations.create(Conversation.create('B', 2, [2, 3]));
  for (let id = 1; id <= 66; id++) {
    await messages.save(Message.fromDatabase({
      id, sender_id: 2, conversation_id: id === 66 ? second.id : first.id, created_at: new Date(500),
    }));
  }
  const input = { conversationId: first.id, userId: 1, recent: true };
  const page = await handler.handle(input);
  expect(page.map(message => message.id)).toEqual(Array.from({ length: 50 }, (_, index) => index + 16));
  const older = await handler.handle({ ...input, beforeId: page[0].id });
  expect(older.map(message => message.id)).toEqual(Array.from({ length: 15 }, (_, index) => index + 1));
  await expect(handler.handle({ ...input, beforeId: 66 })).rejects.toThrow('Invalid message cursor');
});
