import { Message } from '../entities/Message.js';
export interface MessageRepository {
  findById(id: number): Promise<Message | null>;
  findByConversationId(conversationId: number, limit?: number, offset?: number, recent?: boolean, before?: Message): Promise<Message[]>;
  save(message: Message): Promise<Message>;
  delete(id: number): Promise<void>;
  getUnreadCounts(userId: number): Promise<Map<number, number>>;
}
