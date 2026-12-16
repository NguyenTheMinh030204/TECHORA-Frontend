export type ChatConversationStatus = 'OPEN' | 'ASSIGNED' | 'CLOSED';
export type ChatSenderRole = 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'SYSTEM';
export type ChatMessageType = 'TEXT' | 'IMAGE' | 'PRODUCT_CARD' | 'ORDER_CARD';

export interface ChatConversation {
  conversationId: number;
  customerId: number;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  assignedStaffId?: number | null;
  assignedStaffName?: string | null;
  status: ChatConversationStatus;
  lastMessagePreview?: string | null;
  lastMessageAt: string;
  customerUnreadCount: number;
  staffUnreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  messageId: number;
  conversationId: number;
  senderId?: number | null;
  senderName: string;
  senderRole: ChatSenderRole;
  messageType: ChatMessageType;
  content: string;
  metadataJson?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ChatMessagesPage {
  conversation: ChatConversation;
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface AdminChatConversationList {
  content: ChatConversation[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  statusCounts: Record<string, number>;
  totalUnreadForStaff: number;
}

export interface ChatCustomerOrderSummary {
  orderId: number;
  orderCode: string;
  status: string;
  paymentStatus: string;
  finalAmount: number;
  createdAt: string;
}

export interface ChatCustomerContext {
  userId: number;
  fullName: string;
  email: string;
  phone?: string | null;
  joinedAt: string;
  recentOrders: ChatCustomerOrderSummary[];
}

export interface ChatProductCardPayload {
  productId: number;
  name: string;
  price: number;
  thumbnail?: string;
  variantId?: number;
  sku?: string;
  variantName?: string;
  color?: string;
  ramGb?: number;
  romGb?: number;
  connectionType?: string;
  availableQty?: number;
  attributes?: Record<string, string | number | boolean>;
}

export interface ChatOrderCardPayload {
  orderId: number;
  orderCode: string;
  status: string;
  paymentStatus?: string;
  finalAmount: number;
  createdAt?: string;
}

export interface ChatTypingEvent {
  conversationId: number;
  userId: number;
  senderRole: string;
  isTyping: boolean;
}
