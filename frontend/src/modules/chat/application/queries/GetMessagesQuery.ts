export class GetMessagesQuery {
  readonly conversationId: number;
  readonly before?: number;

  constructor(conversationId: number, before?: number) {
    this.conversationId = conversationId;
    this.before = before;
  }
}
