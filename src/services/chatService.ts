import * as signalR from '@microsoft/signalr';
import { apiClient, API_BASE_URL } from './apiClient';
import {
  AdminChatConversationList,
  ChatConversation,
  ChatCustomerContext,
  ChatMessage,
  ChatMessageType,
  ChatMessagesPage,
  ChatTypingEvent,
} from '../types/chat';

interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  message?: string;
  data: T;
}

function resolveChatHubUrl(): string {
  try {
    const parsed = new URL(API_BASE_URL, window.location.origin);
    return `${parsed.origin}/hubs/chat`;
  } catch {
    return '/hubs/chat';
  }
}

export const chatService = {
  async getOrCreateMyConversation(): Promise<ChatConversation> {
    const res = await apiClient.get<ApiEnvelope<ChatConversation>>('/chat/my-conversation');
    return res.data.data;
  },

  async getMessages(conversationId: number, beforeMessageId?: number, limit = 50): Promise<ChatMessagesPage> {
    const res = await apiClient.get<ApiEnvelope<ChatMessagesPage>>(
      `/chat/conversations/${conversationId}/messages`,
      { params: { ...(beforeMessageId ? { beforeMessageId } : {}), limit } }
    );
    return res.data.data;
  },

  async sendMessage(
    conversationId: number,
    payload: { content: string; messageType?: ChatMessageType; metadataJson?: string }
  ): Promise<ChatMessage> {
    const res = await apiClient.post<ApiEnvelope<ChatMessage>>(
      `/chat/conversations/${conversationId}/messages`,
      {
        content: payload.content,
        messageType: payload.messageType || 'TEXT',
        metadataJson: payload.metadataJson,
      }
    );
    return res.data.data;
  },

  async markAsRead(conversationId: number): Promise<ChatConversation> {
    const res = await apiClient.post<ApiEnvelope<ChatConversation>>(`/chat/conversations/${conversationId}/read`);
    return res.data.data;
  },

  async getStaffConversations(params: {
    status?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Promise<AdminChatConversationList> {
    const res = await apiClient.get<ApiEnvelope<AdminChatConversationList>>('/admin/chat/conversations', {
      params,
    });
    return res.data.data;
  },

  async getCustomerContext(conversationId: number): Promise<ChatCustomerContext> {
    const res = await apiClient.get<ApiEnvelope<ChatCustomerContext>>(
      `/admin/chat/conversations/${conversationId}/context`
    );
    return res.data.data;
  },

  async claimConversation(conversationId: number): Promise<ChatConversation> {
    const res = await apiClient.post<ApiEnvelope<ChatConversation>>(
      `/admin/chat/conversations/${conversationId}/claim`
    );
    return res.data.data;
  },

  async closeConversation(conversationId: number): Promise<ChatConversation> {
    const res = await apiClient.post<ApiEnvelope<ChatConversation>>(
      `/admin/chat/conversations/${conversationId}/close`
    );
    return res.data.data;
  },
};

type MessageListener = (message: ChatMessage) => void;
type ConversationListener = (conversation: ChatConversation) => void;
type TypingListener = (event: ChatTypingEvent) => void;
type ReadListener = (payload: { conversationId: number; readerRole: string; readAt: string }) => void;
type ReconnectListener = () => void;

class ChatRealtimeClient {
  private connection: signalR.HubConnection | null = null;
  private startPromise: Promise<void> | null = null;
  private activeConversationIds = new Set<number>();

  private messageListeners = new Set<MessageListener>();
  private conversationListeners = new Set<ConversationListener>();
  private typingListeners = new Set<TypingListener>();
  private readListeners = new Set<ReadListener>();
  private reconnectListeners = new Set<ReconnectListener>();

  async ensureConnected(): Promise<void> {
    const token = localStorage.getItem('access_token');
    if (!token) return;

    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      return;
    }

    if (this.startPromise) {
      return this.startPromise;
    }

    if (!this.connection) {
      this.connection = new signalR.HubConnectionBuilder()
        .withUrl(resolveChatHubUrl(), {
          accessTokenFactory: () => localStorage.getItem('access_token') || '',
        })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
        .configureLogging(signalR.LogLevel.Warning)
        .build();

      this.connection.on('ReceiveMessage', (msg: ChatMessage) => {
        this.messageListeners.forEach((fn) => fn(msg));
      });
      this.connection.on('ConversationUpdated', (conv: ChatConversation) => {
        this.conversationListeners.forEach((fn) => fn(conv));
      });
      this.connection.on('UserTyping', (evt: ChatTypingEvent) => {
        this.typingListeners.forEach((fn) => fn(evt));
      });
      this.connection.on('MessagesRead', (payload: { conversationId: number; readerRole: string; readAt: string }) => {
        this.readListeners.forEach((fn) => fn(payload));
      });

      this.connection.onreconnected(async () => {
        for (const convId of this.activeConversationIds) {
          try {
            await this.connection?.invoke('JoinConversation', convId);
          } catch {
            // Ignore join error if conversation access changed.
          }
        }
        this.reconnectListeners.forEach((fn) => fn());
      });
    }

    if (this.connection.state === signalR.HubConnectionState.Disconnected) {
      this.startPromise = this.connection
        .start()
        .then(async () => {
          for (const convId of this.activeConversationIds) {
            try {
              await this.connection?.invoke('JoinConversation', convId);
            } catch {
              // Ignore join errors on reconnect.
            }
          }
        })
        .catch(() => {
          // Connection will be retried when next action occurs.
        })
        .finally(() => {
          this.startPromise = null;
        });
      return this.startPromise;
    }
  }

  async stop(): Promise<void> {
    this.activeConversationIds.clear();
    if (this.connection) {
      const conn = this.connection;
      this.connection = null;
      this.startPromise = null;
      try {
        await conn.stop();
      } catch {
        // Ignore stop errors.
      }
    }
  }

  async joinConversation(conversationId: number): Promise<void> {
    this.activeConversationIds.add(conversationId);
    await this.ensureConnected();
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke('JoinConversation', conversationId);
      } catch {
        // Ignore if transient disconnect occurs.
      }
    }
  }

  async leaveConversation(conversationId: number): Promise<void> {
    this.activeConversationIds.delete(conversationId);
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke('LeaveConversation', conversationId);
      } catch {
        // Ignore leave errors.
      }
    }
  }

  async sendTyping(conversationId: number, isTyping: boolean): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke('SendTyping', conversationId, isTyping);
      } catch {
        // Ignore typing errors.
      }
    }
  }

  onMessage(fn: MessageListener): () => void {
    this.messageListeners.add(fn);
    return () => this.messageListeners.delete(fn);
  }

  onConversationUpdated(fn: ConversationListener): () => void {
    this.conversationListeners.add(fn);
    return () => this.conversationListeners.delete(fn);
  }

  onTyping(fn: TypingListener): () => void {
    this.typingListeners.add(fn);
    return () => this.typingListeners.delete(fn);
  }

  onRead(fn: ReadListener): () => void {
    this.readListeners.add(fn);
    return () => this.readListeners.delete(fn);
  }

  onReconnected(fn: ReconnectListener): () => void {
    this.reconnectListeners.add(fn);
    return () => this.reconnectListeners.delete(fn);
  }
}

export const chatRealtime = new ChatRealtimeClient();
