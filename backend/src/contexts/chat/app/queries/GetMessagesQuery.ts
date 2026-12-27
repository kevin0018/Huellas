export interface GetMessagesQuery {
  conversationId: number;
  userId: number;
  recent?: boolean;
  beforeId?: number;
  limit?: number;
  offset?: number;
}
