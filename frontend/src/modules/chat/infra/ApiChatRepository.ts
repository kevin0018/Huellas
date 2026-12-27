import { ClientError } from '../../../shared/errors/ClientError';
import { ensureResponseOk, fetchResponse } from '../../../shared/api/response';
import type { ChatRepository } from '../domain/ChatRepository';
import type { 
  Conversation, 
  Message, 
  CreateConversationData, 
  SendMessageData,
  ConversationListItem 
} from '../domain/Conversation';
import { AuthService } from '../../auth/infra/AuthService';
import { API_BASE_URL } from '../../../shared/api/apiConfig';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export class ApiChatRepository implements ChatRepository {
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  private async makeRequest<T>(
    endpoint: string, 
    options: RequestInit = {}
  ): Promise<T> {
    const token = AuthService.getToken();
    const url = `${this.baseUrl}${endpoint}`;
    
    try {
      const response = await fetchResponse(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
          ...options.headers,
        },
      });

      await ensureResponseOk(response);

      const result: ApiResponse<T> = await response.json();
      
      if (!result.success) {
        if (result.message) throw new Error(result.message);
        throw new ClientError('REQUEST_FAILED');
      }

      return result.data;
    } catch (error) {
      console.error('[ApiChatRepository] Request failed:', error);
      throw error;
    }
  }

  async createConversation(data: CreateConversationData): Promise<Conversation> {
    return this.makeRequest<Conversation>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getConversations(): Promise<ConversationListItem[]> {
    return this.makeRequest<ConversationListItem[]>('/chat/conversations');
  }

  async getConversation(id: number): Promise<Conversation> {
    return this.makeRequest<Conversation>(`/chat/conversations/${id}`);
  }

  async archiveConversation(id: number): Promise<void> {
    await this.makeRequest<void>(`/chat/conversations/${id}/archive`, {
      method: 'PUT',
    });
  }

  async sendMessage(data: SendMessageData): Promise<Message> {
    return this.makeRequest<Message>(`/chat/conversations/${data.conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content: data.content,
        type: data.type || 'text',
      }),
    });
  }

  async getMessages(conversationId: number, before?: number): Promise<Message[]> {
    const query = before === undefined ? 'latest=1' : `before=${before}`;
    return this.makeRequest<Message[]>(`/chat/conversations/${conversationId}/messages?${query}`);
  }

  async markMessageAsRead(messageId: number): Promise<void> {
    await this.makeRequest<void>(`/chat/messages/${messageId}/read`, {
      method: 'PUT',
    });
  }

  async getUnreadCount(): Promise<number> {
    const result = await this.makeRequest<{ count: number }>('/chat/messages/unread/count');
    return result.count;
  }
}
