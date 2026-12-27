import { CreateConversationCommand } from '../../modules/chat/application/commands/CreateConversationCommand';
import { CreateConversationCommandHandler } from '../../modules/chat/application/commands/CreateConversationCommandHandler';
import { GetConversationsQuery } from '../../modules/chat/application/queries/GetConversationsQuery';
import { GetConversationsQueryHandler } from '../../modules/chat/application/queries/GetConversationsQueryHandler';
import { ApiChatRepository } from '../../modules/chat/infra/ApiChatRepository';
import type { VolunteerPostListItem } from '../../modules/posts/domain/types';

// Keep private conversations and socket subscriptions out of the directory.
// Only an explicit contact request needs to resolve a direct thread.
export async function contactVolunteer(userId: number, post: VolunteerPostListItem, title: string) {
  const authorId = post.author.id;
  const repository = new ApiChatRepository();
  const conversations = await new GetConversationsQueryHandler(repository).handle(new GetConversationsQuery());
  const existing = conversations.find(conversation =>
    conversation.participants.length === 2 &&
    conversation.participants.some(person => person.id === authorId) &&
    conversation.participants.some(person => person.id === userId) &&
    (conversation.title === post.title || conversation.title?.endsWith(`: ${post.title}`))
  );
  if (existing) return existing.id;

  const created = await new CreateConversationCommandHandler(repository).handle(
    new CreateConversationCommand(title, [userId, authorId]),
  );
  return created.id;
}
