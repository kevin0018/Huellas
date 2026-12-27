import type { ConversationRepository } from '../../domain/repositories/ConversationRepository.js';
import { Message } from '../../domain/entities/Message.js';
import { MessageRepository } from '../../domain/repositories/MessageRepository.js';

export class MemoryMessageRepository implements MessageRepository {
  private messages: Map<number, Message> = new Map();
  private currentId = 1;

  constructor(private readonly conversations?: ConversationRepository) {}

  async findById(id: number): Promise<Message | null> {
    return this.messages.get(id) || null;
  }

  async findByConversationId(conversationId: number, limit: number = 50, offset: number = 0, recent = false, before?: Message): Promise<Message[]> {
    const conversationMessages: Message[] = [];
    
    for (const message of this.messages.values()) {
      if (message.conversationId === conversationId) {
        conversationMessages.push(message);
      }
    }
    
    const compare = (a: Message, b: Message) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id;
    const sorted = conversationMessages.filter(m => !before || compare(m, before) < 0).sort(compare);
    if (recent) return sorted.reverse().slice(offset, offset + limit).reverse();
    return sorted.slice(offset, offset + limit);
  }

  async save(message: Message): Promise<Message> {
    if (message.id === 0) {
      // Create new message - simulate database auto-increment
      const messageData = {
        id: this.currentId++,
        conversation_id: message.conversationId,
        sender_id: message.senderId,
        content: message.content,
        type: message.type,
        created_at: new Date(),
        updated_at: new Date()
      };
      
      const savedMessage = Message.fromDatabase(messageData);
      this.messages.set(savedMessage.id, savedMessage);
      return savedMessage;
    } else {
      // Update existing message
      this.messages.set(message.id, message);
      return message;
    }
  }

  async delete(id: number): Promise<void> {
    this.messages.delete(id);
  }

  async getUnreadCounts(userId: number): Promise<Map<number, number>> {
    const counts = new Map<number, number>();
    for (const conversation of await this.conversations?.findByParticipant(userId) ?? []) {
      const unread = [...this.messages.values()].filter(message =>
        message.conversationId === conversation.id && !conversation.hasRead(userId, message));
      if (unread.length) counts.set(conversation.id, unread.length);
    }
    return counts;
  }

  // Helper methods for testing
  clear(): void {
    this.messages.clear();
    this.currentId = 1;
  }

  getAllMessages(): Message[] {
    return Array.from(this.messages.values());
  }

  getMessageCount(): number {
    return this.messages.size;
  }
}
