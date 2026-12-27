import { GetUnreadMessagesCountQuery } from './GetUnreadMessagesCountQuery.js';
import { MessageRepository } from '../../domain/repositories/MessageRepository.js';

export class GetUnreadMessagesCountQueryHandler {
  constructor(private readonly messageRepository: MessageRepository) {}

  byConversation(userId: number) {
    return this.messageRepository.getUnreadCounts(userId);
  }

  async handle(query: GetUnreadMessagesCountQuery): Promise<number> {
    const counts = await this.byConversation(query.userId);
    return Array.from(counts.values()).reduce((sum, count) => sum + count, 0);
  }
}
