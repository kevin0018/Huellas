import { PrismaClient } from '@prisma/client';
import { Message } from '../../domain/entities/Message.js';
import { MessageRepository } from '../../domain/repositories/MessageRepository.js';

export class PrismaMessageRepository implements MessageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: number): Promise<Message | null> {
    const data = await this.prisma.message.findUnique({ where: { id } });
    if (!data) return null;
    return Message.fromDatabase(data);
  }

  async findByConversationId(conversationId: number, limit = 50, offset = 0, recent = false, before?: Message): Promise<Message[]> {
    const direction = recent ? 'desc' : 'asc';
    const data = await this.prisma.message.findMany({
      where: {
        conversation_id: conversationId,
        OR: before ? [
          { created_at: { lt: before.createdAt } },
          { created_at: before.createdAt, id: { lt: before.id } },
        ] : undefined,
      },
      orderBy: [{ created_at: direction }, { id: direction }],
      take: limit,
      skip: offset,
    });
    if (recent) data.reverse();
    return data.map(m => Message.fromDatabase(m));
  }

  async save(message: Message): Promise<Message> {
    if (message.id === 0) {
      // Create new message
      const data = await this.prisma.message.create({
        data: {
          conversation_id: message.conversationId,
          sender_id: message.senderId,
          content: message.content,
          type: message.type,
        },
      });
      return Message.fromDatabase(data);
    } else {
      // Update existing message
      const data = await this.prisma.message.update({
        where: { id: message.id },
        data: {
          content: message.content,
          type: message.type,
          updated_at: new Date(),
          edited_at: message.editedAt,
        },
      });
      return Message.fromDatabase(data);
    }
  }

  async delete(id: number): Promise<void> {
    await this.prisma.message.delete({ where: { id } });
  }

  async getUnreadCounts(userId: number): Promise<Map<number, number>> {
    // One aggregation for the signed-in participant, independent of the number of threads.
    const rows = await this.prisma.$queryRaw<Array<{ conversation_id: number; unread: bigint }>>`
      SELECT p.conversation_id, COUNT(*) AS unread
      FROM ConversationParticipant p
      INNER JOIN Message m ON m.conversation_id = p.conversation_id
      WHERE p.user_id = ${userId} AND m.sender_id <> p.user_id
        AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at
          OR (m.created_at = p.last_read_at AND m.id > p.last_read_message_id))
      GROUP BY p.conversation_id
    `;
    return new Map(rows.map(row => [row.conversation_id, Number(row.unread)]));
  }
}
