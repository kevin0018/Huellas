import { describe, it, expect } from 'vitest';
import { GetUnreadMessagesCountQueryHandler } from '../../../app/queries/GetUnreadMessagesCountQueryHandler.js';
import { MarkMessageAsReadCommandHandler } from '../../../app/commands/MarkMessageAsReadCommandHandler.js';
import { Conversation } from '../../../domain/entities/Conversation.js';
import { Message } from '../../../domain/entities/Message.js';
import { MemoryConversationRepository } from '../../../infra/repositories/MemoryConversationRepository.js';
import { MemoryMessageRepository } from '../../../infra/repositories/MemoryMessageRepository.js';

describe('unread chat messages', () => {
  it('counts only incoming messages for each participant and never advances past the confirmed message', async () => {
    const threads = new MemoryConversationRepository();
    const messages = new MemoryMessageRepository(threads);
    const count = new GetUnreadMessagesCountQueryHandler(messages);
    const mark = new MarkMessageAsReadCommandHandler(messages, threads);
    const a = await threads.create(Conversation.create('Paseos', 1, [1, 2]));
    const b = await threads.create(Conversation.create('Visitas', 1, [1, 3]));
    const at = new Date('2026-02-13T10:00:00.001Z');
    for (const [id, thread, sender] of [[1, a.id, 2], [2, a.id, 2], [3, b.id, 3], [4, a.id, 1]]) {
      await messages.save(Message.fromDatabase({ id, conversation_id: thread, sender_id: sender, created_at: at }));
    }
    expect(await count.byConversation(1)).toEqual(new Map([[a.id, 2], [b.id, 1]]));
    expect(await count.handle({ userId: 1 })).toBe(3);
    expect(await count.handle({ userId: 2 })).toBe(1);
    expect(await count.handle({ userId: 4 })).toBe(0);
    await expect(mark.handle({ userId: 3, messageId: 1 })).rejects.toThrow();
    await mark.handle({ userId: 1, messageId: 4 });
    expect(await count.handle({ userId: 1 })).toBe(3);
    await mark.handle({ userId: 1, messageId: 1 });
    expect(await count.byConversation(1)).toEqual(new Map([[a.id, 1], [b.id, 1]]));
    await mark.handle({ userId: 1, messageId: 2 });
    await mark.handle({ userId: 1, messageId: 1 });
    expect(await count.byConversation(1)).toEqual(new Map([[b.id, 1]]));
    expect(await count.handle({ userId: 2 })).toBe(1);
    await mark.handle({ userId: 1, messageId: 3 });
    expect(await count.handle({ userId: 1 })).toBe(0);
  });

  it('treats a timestamp without a message id as a legacy read and keeps later messages unread', () => {
    const at = new Date('2026-04-04T10:00:00.123Z');
    const thread = Conversation.create('Gatos', 1, [1, 2]);
    thread.advanceRead(1, at, null);
    const incoming = (time: Date) => Message.fromDatabase({ id: 21, conversation_id: thread.id, sender_id: 2, created_at: time });
    expect(thread.hasRead(1, incoming(at))).toBe(true);
    expect(thread.hasRead(1, incoming(new Date(+at + 1)))).toBe(false);
  });
});
