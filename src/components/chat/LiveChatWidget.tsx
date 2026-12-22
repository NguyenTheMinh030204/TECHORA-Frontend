import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  MessageCircle,
  X,
  Send,
  Image as ImageIcon,
  ShoppingBag,
  Loader2,
  ChevronUp,
  CheckCheck,
  Sparkles,
  LogIn,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useChatStore } from '../../stores/chatStore';
import { chatRealtime } from '../../services/chatService';
import { storageService } from '../../services/storageService';
import { orderService } from '../../services/orderService';
import { useToastStore } from '../../stores/toastStore';
import { formatVND } from '../common/PriceDisplay';
import { ChatOrderCardPayload, ChatProductCardPayload } from '../../types/chat';

const QUICK_PROMPTS = [
  'Tư vấn chọn máy phù hợp nhu cầu',
  'Kiểm tra tình trạng đơn hàng',
  'Chính sách bảo hành & đổi trả 1-1',
];

function parseUtcDate(iso: string): Date {
  const trimmed = (iso || '').trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  return new Date(hasTz ? trimmed : `${trimmed}Z`);
}

function formatTime(iso: string): string {
  try {
    return parseUtcDate(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    });
  } catch {
    return '';
  }
}

function formatFullDateTime(iso: string): string {
  try {
    return parseUtcDate(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    });
  } catch {
    return '';
  }
}

function getVietnamDateKey(iso: string): string {
  try {
    return parseUtcDate(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  } catch {
    return '';
  }
}

function formatChatDateSeparator(iso: string): string {
  const key = getVietnamDateKey(iso);
  if (!key) return '';
  const now = new Date();
  const todayKey = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const yesterdayKey = new Date(now.getTime() - 86_400_000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  const formattedDate = parseUtcDate(iso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  if (key === todayKey) return `Hôm nay • ${formattedDate}`;
  if (key === yesterdayKey) return `Hôm qua • ${formattedDate}`;
  return formattedDate;
}

function formatVariantSpecs(p: ChatProductCardPayload): string {
  const parts: string[] = [];
  if (p.color) parts.push(p.color);
  if (p.ramGb && p.ramGb > 0) parts.push(`${p.ramGb}GB RAM`);
  if (p.romGb && p.romGb > 0) parts.push(`${p.romGb}GB`);
  if (p.connectionType) parts.push(p.connectionType);
  if (parts.length === 0 && p.variantName) parts.push(p.variantName);
  return parts.join(' • ');
}

function parseJsonSafe<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const LiveChatWidget: React.FC = () => {
  const { isAuthenticated, user, token } = useAuthStore();
  const isInternalAccount = isAuthenticated && (user?.role === 'STAFF' || user?.role === 'ADMIN');
  const { showToast } = useToastStore();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    isOpen,
    isLoading,
    isSending,
    conversation,
    messages,
    hasMore,
    unreadCount,
    staffTyping,
    pendingProduct,
    error,
    setOpen,
    clearPendingProduct,
    initializeCustomerChat,
    loadMoreMessages,
    sendMessage,
    appendIncomingMessage,
    updateConversation,
    setStaffTyping,
    markMessagesAsReadByStaff,
    resetOnLogout,
  } = useChatStore();

  const [draft, setDraft] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [pendingImage, setPendingImage] = useState<{ imageUrl: string; fileName: string } | null>(null);
  const [showOrderPicker, setShowOrderPicker] = useState(false);
  const [recentOrders, setRecentOrders] = useState<ChatOrderCardPayload[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const initializedUserIdRef = useRef<number | null>(null);

  // Sync SignalR lifecycle and customer conversation with authentication state (CUSTOMER only).
  useEffect(() => {
    if (!isAuthenticated || !token || !user?.userId || isInternalAccount) {
      initializedUserIdRef.current = null;
      resetOnLogout();
      return;
    }

    if (initializedUserIdRef.current !== user.userId) {
      initializedUserIdRef.current = user.userId;
      initializeCustomerChat();
    }

    const unsubMsg = chatRealtime.onMessage((msg) => {
      appendIncomingMessage(msg);
    });
    const unsubConv = chatRealtime.onConversationUpdated((conv) => {
      updateConversation(conv);
    });
    const unsubTyping = chatRealtime.onTyping((evt) => {
      const currentConvId = useChatStore.getState().conversation?.conversationId;
      if (currentConvId === evt.conversationId && evt.senderRole !== 'CUSTOMER') {
        setStaffTyping(evt.isTyping);
      }
    });
    const unsubRead = chatRealtime.onRead((payload) => {
      const currentConvId = useChatStore.getState().conversation?.conversationId;
      if (currentConvId === payload.conversationId && payload.readerRole !== 'CUSTOMER') {
        markMessagesAsReadByStaff();
      }
    });
    const unsubReconnect = chatRealtime.onReconnected(() => {
      initializeCustomerChat();
    });

    return () => {
      unsubMsg();
      unsubConv();
      unsubTyping();
      unsubRead();
      unsubReconnect();
    };
  }, [
    isAuthenticated,
    isInternalAccount,
    token,
    user?.userId,
    initializeCustomerChat,
    appendIncomingMessage,
    updateConversation,
    setStaffTyping,
    markMessagesAsReadByStaff,
    resetOnLogout,
  ]);

  // Auto-scroll to bottom when opening or receiving new messages.
  useEffect(() => {
    if (!isOpen) return;
    const id = window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
    return () => window.clearTimeout(id);
  }, [isOpen, messages.length, staffTyping]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!conversation) return;
    chatRealtime.sendTyping(conversation.conversationId, val.trim().length > 0);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      if (conversation) {
        chatRealtime.sendTyping(conversation.conversationId, false);
      }
    }, 1800);
  };

  const handleSendPendingProduct = async () => {
    if (!pendingProduct || isSending) return;
    try {
      await sendMessage(
        pendingProduct.name,
        'PRODUCT_CARD',
        JSON.stringify(pendingProduct)
      );
      clearPendingProduct();
    } catch {
      showToast('Không thể gửi thông tin sản phẩm.', 'error');
    }
  };

  const handleSendText = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if ((!text && !pendingProduct && !pendingImage) || isSending) return;

    try {
      if (pendingProduct) {
        await sendMessage(
          pendingProduct.name,
          'PRODUCT_CARD',
          JSON.stringify(pendingProduct)
        );
        clearPendingProduct();
      }
      if (pendingImage) {
        const imgToSend = pendingImage;
        setPendingImage(null);
        if (!overrideText && text) setDraft('');
        if (conversation) {
          chatRealtime.sendTyping(conversation.conversationId, false);
        }
        await sendMessage(
          text || imgToSend.fileName || 'Hình ảnh đính kèm',
          'IMAGE',
          JSON.stringify({ imageUrl: imgToSend.imageUrl, ...(text ? { caption: text } : {}) })
        );
        return;
      }
      if (text) {
        if (!overrideText) setDraft('');
        if (conversation) {
          chatRealtime.sendTyping(conversation.conversationId, false);
        }
        await sendMessage(text, 'TEXT');
      }
    } catch {
      showToast('Gửi tin nhắn thất bại, vui lòng thử lại.', 'error');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'warning');
      return;
    }

    setIsUploadingImage(true);
    try {
      const uploaded = await storageService.uploadImageFile({
        storageType: 'REVIEWS',
        file,
        errorContext: 'Tải ảnh chat',
      });
      setPendingImage({
        imageUrl: uploaded.imageUrl,
        fileName: file.name || 'Hình ảnh đính kèm',
      });
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải ảnh lên.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleToggleOrderPicker = async () => {
    const next = !showOrderPicker;
    setShowOrderPicker(next);
    if (!next || recentOrders.length > 0) return;

    setIsLoadingOrders(true);
    try {
      const orders = await orderService.getMyOrders({ page: 1, size: 5 });
      setRecentOrders(
        orders.slice(0, 5).map((o) => ({
          orderId: Number(o.orderId),
          orderCode: o.orderCode,
          status: o.status,
          paymentStatus: o.paymentStatus,
          finalAmount: Number(o.totalAmount || 0),
          createdAt: o.createdAt,
        }))
      );
    } catch {
      showToast('Không tải được danh sách đơn hàng gần đây.', 'error');
    } finally {
      setIsLoadingOrders(false);
    }
  };

  const handleSendOrderCard = async (order: ChatOrderCardPayload) => {
    setShowOrderPicker(false);
    try {
      await sendMessage(
        `Hỗ trợ đơn hàng ${order.orderCode}`,
        'ORDER_CARD',
        JSON.stringify(order)
      );
    } catch {
      showToast('Không thể đính kèm đơn hàng.', 'error');
    }
  };

  if (isInternalAccount) {
    return null;
  }

  const statusText = !conversation
    ? 'Sẵn sàng hỗ trợ trực tuyến'
    : conversation.status === 'ASSIGNED' && conversation.assignedStaffName
    ? `${conversation.assignedStaffName} đang hỗ trợ`
    : conversation.status === 'CLOSED'
    ? 'Phiên đã đóng • Nhắn để mở lại'
    : 'Đang kết nối tư vấn viên...';

  return (
    <div className="fixed bottom-[74px] md:bottom-6 right-4 sm:right-6 z-40 font-sans">
      {isOpen ? (
        <div
          className="w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[calc(100vh-7rem)] bg-canvas border border-hairline-soft rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
          role="dialog"
          aria-label="Trò chuyện với nhân viên TECHORA"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-primary text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <MessageCircle size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-tight truncate">
                  Tư vấn trực tuyến TECHORA
                </div>
                <div className="text-[11px] text-white/85 flex items-center gap-1.5 truncate mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0" />
                  <span className="truncate">{statusText}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/15 transition text-white"
              aria-label="Thu gọn khung chat"
            >
              <X size={18} />
            </button>
          </div>

          {!isAuthenticated ? (
            /* Guest CTA */
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-surface-soft/30">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles size={26} />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-sm font-bold text-ink-deep">
                  Trò chuyện trực tiếp với nhân viên TECHORA
                </h4>
                <p className="text-xs text-steel leading-relaxed">
                  Đăng nhập để đồng bộ lịch sử trò chuyện, gửi nhanh sản phẩm đang xem và kiểm tra đơn hàng cùng tư vấn viên.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
                }}
                className="btn-buy px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 shadow-xs"
              >
                <LogIn size={14} />
                <span>Đăng nhập để bắt đầu chat</span>
              </button>
            </div>
          ) : (
            <>
              {/* Messages body */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-surface-soft/30">
                {hasMore && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={loadMoreMessages}
                      disabled={isLoading}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-canvas border border-hairline-soft text-[11px] font-semibold text-steel hover:text-ink-deep transition"
                    >
                      <ChevronUp size={12} />
                      <span>Tải tin nhắn cũ hơn</span>
                    </button>
                  </div>
                )}

                {isLoading && messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-steel gap-2">
                    <Loader2 size={16} className="animate-spin text-primary" />
                    <span>Đang tải hội thoại...</span>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    if (m.senderRole === 'SYSTEM') {
                      return (
                        <div key={m.messageId} className="flex justify-center">
                          <div className="max-w-[90%] px-3 py-1.5 rounded-xl bg-canvas border border-hairline-soft text-[11px] text-steel text-center leading-relaxed">
                            {m.content}
                          </div>
                        </div>
                      );
                    }

                    const isMe = m.senderRole === 'CUSTOMER';
                    const isLastCustomerMsg =
                      isMe && idx === messages.map((x) => x.senderRole).lastIndexOf('CUSTOMER');

                    const productPayload =
                      m.messageType === 'PRODUCT_CARD'
                        ? parseJsonSafe<ChatProductCardPayload>(m.metadataJson)
                        : null;
                    const orderPayload =
                      m.messageType === 'ORDER_CARD'
                        ? parseJsonSafe<ChatOrderCardPayload>(m.metadataJson)
                        : null;
                    const imagePayload =
                      m.messageType === 'IMAGE'
                        ? parseJsonSafe<{ imageUrl?: string; caption?: string }>(m.metadataJson)
                        : null;

                    const currentDateKey = getVietnamDateKey(m.createdAt);
                    const prevDateKey = idx > 0 ? getVietnamDateKey(messages[idx - 1].createdAt) : '';
                    const showDateDivider = Boolean(currentDateKey) && currentDateKey !== prevDateKey;

                    return (
                      <React.Fragment key={m.messageId}>
                        {showDateDivider && (
                          <div className="flex justify-center my-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-canvas border border-hairline-soft text-[10px] font-medium text-steel shadow-2xs">
                              {formatChatDateSeparator(m.createdAt)}
                            </span>
                          </div>
                        )}
                      <div
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        {!isMe && (
                          <span className="text-[10px] font-semibold text-steel mb-0.5 px-1">
                            {m.senderName}
                          </span>
                        )}

                        {m.messageType === 'IMAGE' && imagePayload?.imageUrl ? (
                          <div
                            className={`max-w-[230px] rounded-2xl overflow-hidden border shadow-xs ${
                              isMe
                                ? 'bg-primary text-white border-primary'
                                : 'bg-canvas text-ink-deep border-hairline-soft'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => window.open(imagePayload.imageUrl, '_blank', 'noopener,noreferrer')}
                              className="block w-full hover:opacity-95 transition"
                            >
                              <img
                                src={imagePayload.imageUrl}
                                alt={m.content}
                                className="max-h-48 w-full object-cover block"
                              />
                            </button>
                            {imagePayload.caption && (
                              <div className="px-3 py-1.5 text-xs leading-relaxed whitespace-pre-wrap break-words">
                                {imagePayload.caption}
                              </div>
                            )}
                          </div>
                        ) : m.messageType === 'PRODUCT_CARD' && productPayload ? (
                          <Link
                            to={`/products/${productPayload.productId}`}
                            className="max-w-[265px] bg-canvas border border-hairline-soft rounded-xl p-2.5 flex items-start gap-2.5 shadow-xs hover:border-primary/50 transition"
                          >
                            {productPayload.thumbnail && (
                              <img
                                src={productPayload.thumbnail}
                                alt={productPayload.name}
                                className="w-12 h-12 rounded-lg object-contain bg-surface-soft p-1 shrink-0"
                              />
                            )}
                            <div className="min-w-0 text-left space-y-0.5">
                              <div className="text-[11px] font-bold text-ink-deep line-clamp-2">
                                {productPayload.name}
                              </div>
                              {formatVariantSpecs(productPayload) && (
                                <div className="text-[10px] text-steel truncate">
                                  {formatVariantSpecs(productPayload)}
                                </div>
                              )}
                              {productPayload.sku && (
                                <div className="text-[9px] font-mono text-steel/80 truncate">
                                  SKU: {productPayload.sku}
                                </div>
                              )}
                              <div className="text-xs font-extrabold text-primary pt-0.5">
                                {formatVND(productPayload.price)}
                              </div>
                            </div>
                          </Link>
                        ) : m.messageType === 'ORDER_CARD' && orderPayload ? (
                          <Link
                            to={`/order-tracking?code=${encodeURIComponent(orderPayload.orderCode)}`}
                            className="max-w-[250px] bg-canvas border border-hairline-soft rounded-xl p-2.5 space-y-1 shadow-xs hover:border-primary/50 transition text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-primary font-mono">
                                #{orderPayload.orderCode}
                              </span>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-soft text-ink-deep">
                                {orderPayload.status}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-ink-deep">
                              Tổng: {formatVND(orderPayload.finalAmount)}
                            </div>
                          </Link>
                        ) : (
                          <div
                            className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                              isMe
                                ? 'bg-primary text-white rounded-br-sm'
                                : 'bg-canvas border border-hairline-soft text-ink-deep rounded-bl-sm'
                            }`}
                          >
                            {m.content}
                          </div>
                        )}

                        <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] text-steel">
                          <span title={formatFullDateTime(m.createdAt)}>{formatTime(m.createdAt)}</span>
                          {isLastCustomerMsg && m.isRead && (
                            <span className="inline-flex items-center gap-0.5 text-primary font-medium">
                              <CheckCheck size={11} />
                              <span>Đã xem</span>
                            </span>
                          )}
                        </div>
                      </div>
                      </React.Fragment>
                    );
                  })
                )}

                {messages.length <= 2 && !isLoading && (
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleSendText(q)}
                        className="px-2.5 py-1.5 rounded-full bg-canvas border border-hairline-soft hover:border-primary text-[11px] font-medium text-ink-deep hover:text-primary transition text-left"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                {staffTyping && (
                  <div className="flex items-center gap-1.5 text-[11px] text-steel italic px-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
                    <span>Tư vấn viên đang soạn tin...</span>
                  </div>
                )}

                {error && (
                  <div className="text-[11px] text-critical bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-2.5 py-1.5">
                    {error}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Pending product context bar */}
              {pendingProduct && (
                <div className="px-3 py-2 bg-canvas border-t border-hairline-soft flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    {pendingProduct.thumbnail && (
                      <img
                        src={pendingProduct.thumbnail}
                        alt={pendingProduct.name}
                        className="w-9 h-9 rounded-lg object-contain bg-surface-soft p-0.5 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-ink-deep truncate">
                        {pendingProduct.name}
                      </div>
                      <div className="text-[10px] text-steel truncate">
                        {[formatVariantSpecs(pendingProduct), pendingProduct.sku].filter(Boolean).join(' · ')}
                      </div>
                      <div className="text-[10px] font-bold text-primary">
                        {formatVND(pendingProduct.price)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleSendPendingProduct}
                      disabled={isSending}
                      className="px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-bold hover:bg-primary-deep transition"
                    >
                      Gửi SP
                    </button>
                    <button
                      type="button"
                      onClick={clearPendingProduct}
                      className="p-1 text-steel hover:text-ink-deep"
                      aria-label="Bỏ sản phẩm đính kèm"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              )}

              {/* Recent order picker popover */}
              {showOrderPicker && (
                <div className="px-3 py-2 bg-canvas border-t border-hairline-soft max-h-40 overflow-y-auto space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between text-[11px] font-bold text-ink-deep">
                    <span>Chọn đơn hàng để hỏi nhân viên</span>
                    <button
                      type="button"
                      onClick={() => setShowOrderPicker(false)}
                      className="text-steel hover:text-ink-deep"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  {isLoadingOrders ? (
                    <div className="py-2 text-[11px] text-steel flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin" />
                      <span>Đang tải đơn hàng...</span>
                    </div>
                  ) : recentOrders.length === 0 ? (
                    <div className="py-1.5 text-[11px] text-steel">Bạn chưa có đơn hàng nào gần đây.</div>
                  ) : (
                    recentOrders.map((ord) => (
                      <button
                        key={ord.orderId}
                        type="button"
                        onClick={() => handleSendOrderCard(ord)}
                        className="w-full p-2 rounded-lg border border-hairline-soft hover:border-primary/60 bg-surface-soft/50 flex items-center justify-between text-left text-[11px] transition"
                      >
                        <div>
                          <div className="font-bold font-mono text-primary">#{ord.orderCode}</div>
                          <div className="text-[10px] text-steel">{ord.status}</div>
                        </div>
                        <div className="font-bold text-ink-deep">{formatVND(ord.finalAmount)}</div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Pending image preview */}
              {pendingImage && (
                <div className="px-3 py-2 bg-canvas border-t border-hairline-soft flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={pendingImage.imageUrl}
                      alt={pendingImage.fileName}
                      className="w-11 h-11 rounded-lg object-cover border border-hairline-soft shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-ink-deep truncate">
                        {pendingImage.fileName}
                      </div>
                      <div className="text-[10px] text-steel">
                        Nhập lời nhắn (tùy chọn) rồi bấm Gửi
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    className="p-1 text-steel hover:text-ink-deep shrink-0"
                    aria-label="Xóa ảnh đính kèm"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
                className="p-2.5 bg-canvas border-t border-hairline-soft flex items-center gap-1.5 shrink-0"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
                <button
                  type="button"
                  disabled={isUploadingImage || isSending}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-full text-steel hover:text-primary hover:bg-surface-soft transition disabled:opacity-50"
                  title="Gửi hình ảnh"
                  aria-label="Gửi hình ảnh"
                >
                  {isUploadingImage ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                </button>
                <button
                  type="button"
                  disabled={isSending}
                  onClick={handleToggleOrderPicker}
                  className={`p-2 rounded-full transition ${
                    showOrderPicker
                      ? 'text-primary bg-primary/10'
                      : 'text-steel hover:text-primary hover:bg-surface-soft'
                  }`}
                  title="Đính kèm đơn hàng"
                  aria-label="Đính kèm đơn hàng"
                >
                  <ShoppingBag size={16} />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder="Nhập nội dung cần hỗ trợ..."
                  className="flex-1 h-9 px-3 rounded-full bg-surface-soft border border-hairline-soft text-xs text-ink-deep focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={isSending || (!draft.trim() && !pendingProduct && !pendingImage)}
                  className="w-9 h-9 rounded-full bg-primary hover:bg-primary-deep text-white flex items-center justify-center transition disabled:opacity-40 shrink-0"
                  aria-label="Gửi tin nhắn"
                >
                  {isSending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </button>
              </form>
            </>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative flex items-center gap-2 px-4 py-3 rounded-full bg-primary hover:bg-primary-deep text-white shadow-xl hover:scale-[1.03] active:scale-95 transition-all"
          aria-label="Mở khung trò chuyện với nhân viên"
        >
          <MessageCircle size={20} />
          <span className="text-xs font-bold hidden sm:inline">Chat nhân viên</span>
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-canvas">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
};
