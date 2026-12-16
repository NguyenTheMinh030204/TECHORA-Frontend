import { create } from 'zustand';
import { ChatConversation, ChatMessage, ChatMessageType, ChatProductCardPayload } from '../types/chat';
import { chatRealtime, chatService } from '../services/chatService';

interface ChatStoreState {
  isOpen: boolean;
  isLoading: boolean;
  isSending: boolean;
  conversation: ChatConversation | null;
  messages: ChatMessage[];
  hasMore: boolean;
  unreadCount: number;
  staffTyping: boolean;
  pendingProduct: ChatProductCardPayload | null;
  error: string | null;

  setOpen: (open: boolean) => void;
  openWithProduct: (product: ChatProductCardPayload) => void;
  clearPendingProduct: () => void;
  initializeCustomerChat: () => Promise<void>;
  loadMoreMessages: () => Promise<void>;
  sendMessage: (content: string, messageType?: ChatMessageType, metadataJson?: string) => Promise<void>;
  markCurrentRead: () => Promise<void>;
  appendIncomingMessage: (msg: ChatMessage) => void;
  updateConversation: (conv: ChatConversation) => void;
  setStaffTyping: (typing: boolean) => void;
  markMessagesAsReadByStaff: () => void;
  resetOnLogout: () => void;
}

export const useChatStore = create<ChatStoreState>((set, get) => ({
  isOpen: false,
  isLoading: false,
  isSending: false,
  conversation: null,
  messages: [],
  hasMore: false,
  unreadCount: 0,
  staffTyping: false,
  pendingProduct: null,
  error: null,

  setOpen: (open) => {
    set({ isOpen: open });
    if (open) {
      const conv = get().conversation;
      if (conv && conv.customerUnreadCount > 0) {
        get().markCurrentRead();
      }
    }
  },

  openWithProduct: (product) => {
    set({ isOpen: true, pendingProduct: product });
  },

  clearPendingProduct: () => set({ pendingProduct: null }),

  initializeCustomerChat: async () => {
    set({ isLoading: true, error: null });
    try {
      const conv = await chatService.getOrCreateMyConversation();
      const page = await chatService.getMessages(conv.conversationId, undefined, 50);
      set({
        conversation: page.conversation,
        messages: page.messages,
        hasMore: page.hasMore,
        unreadCount: page.conversation.customerUnreadCount || 0,
        isLoading: false,
      });
      await chatRealtime.joinConversation(conv.conversationId);
      if (get().isOpen && (page.conversation.customerUnreadCount || 0) > 0) {
        await get().markCurrentRead();
      }
    } catch (err: any) {
      set({
        isLoading: false,
        error: err?.response?.data?.message || err?.message || 'Không thể tải lịch sử trò chuyện.',
      });
    }
  },

  loadMoreMessages: async () => {
    const { conversation, messages, hasMore, isLoading } = get();
    if (!conversation || !hasMore || isLoading || messages.length === 0) return;
    const oldestId = messages[0].messageId;
    set({ isLoading: true });
    try {
      const page = await chatService.getMessages(conversation.conversationId, oldestId, 40);
      const existingIds = new Set(messages.map((m) => m.messageId));
      const older = page.messages.filter((m) => !existingIds.has(m.messageId));
      set({
        messages: [...older, ...messages],
        hasMore: page.hasMore,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  sendMessage: async (content, messageType = 'TEXT', metadataJson) => {
    let conv = get().conversation;
    if (!conv) {
      await get().initializeCustomerChat();
      conv = get().conversation;
    }
    if (!conv) return;

    set({ isSending: true, error: null });
    try {
      const msg = await chatService.sendMessage(conv.conversationId, {
        content,
        messageType,
        metadataJson,
      });
      get().appendIncomingMessage(msg);
      set({ isSending: false });
    } catch (err: any) {
      set({
        isSending: false,
        error: err?.response?.data?.message || err?.message || 'Gửi tin nhắn thất bại.',
      });
      throw err;
    }
  },

  markCurrentRead: async () => {
    const conv = get().conversation;
    if (!conv) return;
    try {
      const updated = await chatService.markAsRead(conv.conversationId);
      set({
        conversation: updated,
        unreadCount: 0,
      });
    } catch {
      // Ignore transient mark-read failures.
    }
  },

  appendIncomingMessage: (msg) => {
    const currentConv = get().conversation;
    if (!currentConv || msg.conversationId !== currentConv.conversationId) return;

    set((state) => {
      if (state.messages.some((m) => m.messageId === msg.messageId)) {
        return state;
      }
      const nextUnread =
        !state.isOpen && msg.senderRole !== 'CUSTOMER'
          ? state.unreadCount + 1
          : state.unreadCount;

      return {
        messages: [...state.messages, msg],
        unreadCount: nextUnread,
        staffTyping: msg.senderRole !== 'CUSTOMER' ? false : state.staffTyping,
      };
    });

    if (get().isOpen && msg.senderRole !== 'CUSTOMER' && msg.senderRole !== 'SYSTEM') {
      get().markCurrentRead();
    }
  },

  updateConversation: (conv) => {
    const current = get().conversation;
    if (!current || conv.conversationId !== current.conversationId) return;
    set((state) => ({
      conversation: conv,
      unreadCount: state.isOpen ? 0 : conv.customerUnreadCount,
    }));
  },

  setStaffTyping: (typing) => set({ staffTyping: typing }),

  markMessagesAsReadByStaff: () =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.senderRole === 'CUSTOMER' ? { ...m, isRead: true } : m
      ),
    })),

  resetOnLogout: () => {
    chatRealtime.stop();
    set({
      isOpen: false,
      isLoading: false,
      isSending: false,
      conversation: null,
      messages: [],
      hasMore: false,
      unreadCount: 0,
      staffTyping: false,
      pendingProduct: null,
      error: null,
    });
  },
}));
