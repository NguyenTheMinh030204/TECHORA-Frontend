import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  Search,
  Send,
  Image as ImageIcon,
  UserCheck,
  XCircle,
  X,
  Loader2,
  Mail,
  Phone,
  ShoppingBag,
  Sparkles,
  CheckCheck,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { chatRealtime, chatService } from '../../services/chatService';
import { storageService } from '../../services/storageService';
import { useToastStore } from '../../stores/toastStore';
import { formatVND } from '../../components/common/PriceDisplay';
import {
  ChatConversation,
  ChatCustomerContext,
  ChatMessage,
  ChatOrderCardPayload,
  ChatProductCardPayload,
} from '../../types/chat';

const QUICK_REPLIES = [
  'Chào anh/chị! Em là tư vấn viên TECHORA, em có thể hỗ trợ gì cho mình ạ?',
  'Dạ sản phẩm này bên em đang sẵn hàng, bảo hành chính hãng 12 tháng và hỗ trợ đổi trả 1-1 trong 7 ngày ạ.',
  'Anh/chị cho em xin mã đơn hàng để em kiểm tra tiến độ giao vận giúp mình nhé.',
  'Cảm ơn anh/chị đã liên hệ TECHORA! Nếu cần hỗ trợ thêm, anh/chị cứ nhắn lại cho bên em bất cứ lúc nào ạ.',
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

function formatDateTime(iso: string): string {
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

function getStatusBadge(status: string) {
  switch (status) {
    case 'OPEN':
      return { label: 'Chờ tiếp nhận', cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]' };
    case 'ASSIGNED':
      return { label: 'Đang hỗ trợ', cls: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]' };
    case 'CLOSED':
      return { label: 'Đã đóng', cls: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]' };
    default:
      return { label: status, cls: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]' };
  }
}

export const PortalLiveChatView: React.FC = () => {
  const { showToast } = useToastStore();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'ASSIGNED' | 'CLOSED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [isLoadingList, setIsLoadingList] = useState(true);

  const [activeConv, setActiveConv] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [customerContext, setCustomerContext] = useState<ChatCustomerContext | null>(null);
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [customerTyping, setCustomerTyping] = useState(false);

  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [pendingImage, setPendingImage] = useState<{ imageUrl: string; fileName: string } | null>(null);
  const [showQuickReplies, setShowQuickReplies] = useState(false);

  const activeConvIdRef = useRef<number | null>(null);
  activeConvIdRef.current = activeConv?.conversationId ?? null;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await chatService.getStaffConversations({
        status: statusFilter,
        search: searchTerm.trim() || undefined,
        page: 1,
        size: 50,
      });
      setConversations(res.content);
      setStatusCounts(res.statusCounts || {});
      window.dispatchEvent(new CustomEvent('portal:chat-unread', { detail: res.totalUnreadForStaff || 0 }));
    } catch {
      // Keep previous list on transient polling errors.
    } finally {
      setIsLoadingList(false);
    }
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    setIsLoadingList(true);
    fetchConversations();
  }, [fetchConversations]);

  const selectConversation = useCallback(async (conv: ChatConversation) => {
    const prevId = activeConvIdRef.current;
    if (prevId && prevId !== conv.conversationId) {
      chatRealtime.leaveConversation(prevId);
    }

    setActiveConv(conv);
    setCustomerTyping(false);
    setIsLoadingChat(true);

    try {
      await chatRealtime.joinConversation(conv.conversationId);
      const [msgPage, ctx] = await Promise.all([
        chatService.getMessages(conv.conversationId, undefined, 60),
        chatService.getCustomerContext(conv.conversationId),
      ]);
      setActiveConv(msgPage.conversation);
      setMessages(msgPage.messages);
      setCustomerContext(ctx);

      if (msgPage.conversation.staffUnreadCount > 0) {
        const updated = await chatService.markAsRead(conv.conversationId);
        setActiveConv(updated);
        setConversations((prev) =>
          prev.map((c) => (c.conversationId === updated.conversationId ? updated : c))
        );
      }
    } catch {
      showToast('Không thể tải chi tiết cuộc hội thoại.', 'error');
    } finally {
      setIsLoadingChat(false);
    }
  }, [showToast]);

  // Connect SignalR staff_room and handle live updates.
  useEffect(() => {
    chatRealtime.ensureConnected();

    const unsubMsg = chatRealtime.onMessage((msg) => {
      if (msg.conversationId === activeConvIdRef.current) {
        setMessages((prev) => (prev.some((m) => m.messageId === msg.messageId) ? prev : [...prev, msg]));
        if (msg.senderRole === 'CUSTOMER') {
          setCustomerTyping(false);
          chatService.markAsRead(msg.conversationId).catch(() => {});
        }
      }
    });

    const unsubConv = chatRealtime.onConversationUpdated((updated) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.conversationId === updated.conversationId);
        const next = idx >= 0
          ? prev.map((c) => (c.conversationId === updated.conversationId ? updated : c))
          : [updated, ...prev];
        return [...next].sort(
          (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
        );
      });
      if (updated.conversationId === activeConvIdRef.current) {
        setActiveConv(updated);
      }
      fetchConversations();
    });

    const unsubTyping = chatRealtime.onTyping((evt) => {
      if (evt.conversationId === activeConvIdRef.current && evt.senderRole === 'CUSTOMER') {
        setCustomerTyping(evt.isTyping);
      }
    });

    const unsubRead = chatRealtime.onRead((payload) => {
      if (payload.conversationId === activeConvIdRef.current && payload.readerRole === 'CUSTOMER') {
        setMessages((prev) =>
          prev.map((m) => (m.senderRole !== 'CUSTOMER' ? { ...m, isRead: true } : m))
        );
      }
    });

    const unsubReconnect = chatRealtime.onReconnected(() => {
      fetchConversations();
      if (activeConvIdRef.current) {
        chatService.getMessages(activeConvIdRef.current, undefined, 60).then((p) => {
          setMessages(p.messages);
          setActiveConv(p.conversation);
        }).catch(() => {});
      }
    });

    return () => {
      unsubMsg();
      unsubConv();
      unsubTyping();
      unsubRead();
      unsubReconnect();
      if (activeConvIdRef.current) {
        chatRealtime.leaveConversation(activeConvIdRef.current);
      }
    };
  }, [fetchConversations]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
    return () => window.clearTimeout(id);
  }, [messages.length, customerTyping]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    };
  }, []);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!activeConv) return;
    chatRealtime.sendTyping(activeConv.conversationId, val.trim().length > 0);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      if (activeConv) {
        chatRealtime.sendTyping(activeConv.conversationId, false);
      }
    }, 1800);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!activeConv || (!text && !pendingImage) || isSending) return;

    const imgToSend = pendingImage;
    setDraft('');
    setPendingImage(null);
    setIsSending(true);
    chatRealtime.sendTyping(activeConv.conversationId, false);
    try {
      const msg = imgToSend
        ? await chatService.sendMessage(activeConv.conversationId, {
            content: text || imgToSend.fileName || 'Hình ảnh hỗ trợ',
            messageType: 'IMAGE',
            metadataJson: JSON.stringify({
              imageUrl: imgToSend.imageUrl,
              ...(text ? { caption: text } : {}),
            }),
          })
        : await chatService.sendMessage(activeConv.conversationId, {
            content: text,
            messageType: 'TEXT',
          });
      setMessages((prev) => (prev.some((m) => m.messageId === msg.messageId) ? prev : [...prev, msg]));
    } catch {
      showToast('Không gửi được tin nhắn.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConv) return;
    setIsUploadingImage(true);
    try {
      const uploaded = await storageService.uploadImageFile({
        storageType: 'REVIEWS',
        file,
        errorContext: 'Tải ảnh CSKH',
      });
      setPendingImage({
        imageUrl: uploaded.imageUrl,
        fileName: file.name || 'Hình ảnh hỗ trợ',
      });
    } catch (err: any) {
      showToast(err?.message || 'Tải ảnh thất bại.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleClaim = async () => {
    if (!activeConv) return;
    try {
      const updated = await chatService.claimConversation(activeConv.conversationId);
      setActiveConv(updated);
      showToast('Đã tiếp nhận hỗ trợ khách hàng.', 'success');
    } catch {
      showToast('Không thể tiếp nhận cuộc hội thoại.', 'error');
    }
  };

  const handleClose = async () => {
    if (!activeConv) return;
    try {
      const updated = await chatService.closeConversation(activeConv.conversationId);
      setActiveConv(updated);
      showToast('Đã đóng phiên hỗ trợ.', 'info');
    } catch {
      showToast('Không thể đóng phiên hỗ trợ.', 'error');
    }
  };

  const totalAll =
    (statusCounts.OPEN || 0) + (statusCounts.ASSIGNED || 0) + (statusCounts.CLOSED || 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Trò chuyện trực tuyến (Live Chat)
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 font-mono">
              SignalR Realtime
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Tiếp nhận câu hỏi tư vấn sản phẩm, kiểm tra đơn hàng và chăm sóc khách hàng theo thời gian thực.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-14rem)] min-h-[560px]">
        {/* Left column: Conversations list */}
        <div className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden shadow-xs">
          <div className="p-3 border-b border-slate-200 space-y-2.5">
            <div className="relative">
              <input
                type="text"
                placeholder="Tìm tên, email, SĐT khách..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#D71920]"
              />
              <Search size={14} className="text-slate-400 absolute left-2.5 top-2.5" />
            </div>

            <div className="grid grid-cols-4 gap-1 text-[11px] font-semibold">
              {[
                { key: 'ALL', label: `Tất cả (${totalAll})` },
                { key: 'OPEN', label: `Chờ (${statusCounts.OPEN || 0})` },
                { key: 'ASSIGNED', label: `Đang chat (${statusCounts.ASSIGNED || 0})` },
                { key: 'CLOSED', label: `Đóng (${statusCounts.CLOSED || 0})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStatusFilter(t.key as any)}
                  className={`py-1.5 px-1 rounded-lg border text-center truncate transition ${
                    statusFilter === t.key
                      ? 'bg-[#FCEBEC] text-[#D71920] border-[#F3C6C8] font-bold'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {isLoadingList ? (
              <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 size={14} className="animate-spin" />
                <span>Đang tải hội thoại...</span>
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Chưa có cuộc hội thoại nào phù hợp bộ lọc.
              </div>
            ) : (
              conversations.map((c) => {
                const isSelected = activeConv?.conversationId === c.conversationId;
                const badge = getStatusBadge(c.status);
                return (
                  <button
                    key={c.conversationId}
                    type="button"
                    onClick={() => selectConversation(c)}
                    className={`w-full p-3 text-left transition flex items-start gap-2.5 ${
                      isSelected ? 'bg-[#FCEBEC]/55' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {c.customerName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs truncate ${c.staffUnreadCount > 0 ? 'font-extrabold text-slate-900' : 'font-bold text-slate-800'}`}>
                          {c.customerName}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatTime(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {c.lastMessagePreview || 'Bắt đầu trò chuyện'}
                      </div>
                      <div className="flex items-center justify-between mt-1.5 gap-1">
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {c.staffUnreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#D71920] text-white text-[10px] font-bold flex items-center justify-center">
                            {c.staffUnreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Center column: Active message thread */}
        <div className="lg:col-span-8 xl:col-span-6 bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden shadow-xs">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
              <MessageSquare size={36} className="text-slate-300" />
              <div className="text-sm font-bold text-slate-600">
                Chọn một cuộc hội thoại để bắt đầu hỗ trợ
              </div>
              <p className="text-xs max-w-sm">
                Các tin nhắn mới từ khách hàng sẽ tự động cập nhật ngay lập tức tại danh sách bên trái.
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900 truncate">
                      {activeConv.customerName}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadge(activeConv.status).cls}`}>
                      {getStatusBadge(activeConv.status).label}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {activeConv.assignedStaffName
                      ? `Phụ trách: ${activeConv.assignedStaffName}`
                      : 'Chưa có nhân viên tiếp nhận'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeConv.status !== 'ASSIGNED' && (
                    <button
                      type="button"
                      onClick={handleClaim}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#B9151B] text-white text-xs font-bold transition"
                    >
                      <UserCheck size={14} />
                      <span>Tiếp nhận</span>
                    </button>
                  )}
                  {activeConv.status !== 'CLOSED' && (
                    <button
                      type="button"
                      onClick={handleClose}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
                    >
                      <XCircle size={14} />
                      <span>Đóng phiên</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
                {isLoadingChat ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400 gap-2">
                    <Loader2 size={16} className="animate-spin text-[#D71920]" />
                    <span>Đang tải tin nhắn...</span>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    if (m.senderRole === 'SYSTEM') {
                      return (
                        <div key={m.messageId} className="flex justify-center">
                          <div className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-500 text-center">
                            {m.content}
                          </div>
                        </div>
                      );
                    }

                    const isStaff = m.senderRole !== 'CUSTOMER';
                    const isLastStaffMsg =
                      isStaff && idx === messages.map((x) => x.senderRole !== 'CUSTOMER').lastIndexOf(true);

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
                          <div className="flex justify-center my-2.5">
                            <span className="px-3 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-500 shadow-2xs">
                              {formatChatDateSeparator(m.createdAt)}
                            </span>
                          </div>
                        )}
                      <div
                        className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] font-semibold text-slate-400 mb-0.5 px-1">
                          {m.senderName}
                        </span>

                        {m.messageType === 'IMAGE' && imagePayload?.imageUrl ? (
                          <div
                            className={`max-w-[250px] rounded-2xl overflow-hidden border shadow-xs ${
                              isStaff
                                ? 'bg-[#D71920] text-white border-[#D71920]'
                                : 'bg-white text-slate-800 border-slate-200'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => window.open(imagePayload.imageUrl, '_blank', 'noopener,noreferrer')}
                              className="block w-full hover:opacity-95 transition"
                            >
                              <img src={imagePayload.imageUrl} alt={m.content} className="max-h-52 w-full object-cover block" />
                            </button>
                            {imagePayload.caption && (
                              <div className="px-3 py-1.5 text-xs leading-relaxed whitespace-pre-wrap break-words">
                                {imagePayload.caption}
                              </div>
                            )}
                          </div>
                        ) : m.messageType === 'PRODUCT_CARD' && productPayload ? (
                          <div className="max-w-[290px] bg-white border border-slate-200 rounded-xl p-2.5 flex items-start gap-2.5 shadow-xs">
                            {productPayload.thumbnail && (
                              <img
                                src={productPayload.thumbnail}
                                alt={productPayload.name}
                                className="w-12 h-12 rounded-lg object-contain bg-slate-50 p-1 shrink-0"
                              />
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs font-bold text-slate-900 line-clamp-2">
                                {productPayload.name}
                              </div>
                              {formatVariantSpecs(productPayload) && (
                                <div className="text-[11px] font-medium text-slate-600 truncate">
                                  {formatVariantSpecs(productPayload)}
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {productPayload.sku && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                    {productPayload.sku}
                                  </span>
                                )}
                                {productPayload.availableQty !== undefined && (
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                      productPayload.availableQty > 0
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-rose-50 text-rose-700'
                                    }`}
                                  >
                                    {productPayload.availableQty > 0
                                      ? `Còn ${productPayload.availableQty} sp`
                                      : 'Hết hàng'}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-extrabold text-[#D71920] pt-0.5">
                                {formatVND(productPayload.price)}
                              </div>
                            </div>
                          </div>
                        ) : m.messageType === 'ORDER_CARD' && orderPayload ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/admin?tab=orders`)}
                            title="Mở tab Điều phối đơn hàng"
                            className="max-w-[270px] bg-white border border-slate-200 hover:border-[#D71920]/60 rounded-xl p-2.5 space-y-1 shadow-xs text-left transition"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold font-mono text-[#D71920] inline-flex items-center gap-1">
                                #{orderPayload.orderCode}
                                <ExternalLink size={11} />
                              </span>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                {orderPayload.status}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900">
                              Tổng tiền: {formatVND(orderPayload.finalAmount)}
                            </div>
                          </button>
                        ) : (
                          <div
                            className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                              isStaff
                                ? 'bg-[#D71920] text-white rounded-br-sm'
                                : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                            }`}
                          >
                            {m.content}
                          </div>
                        )}

                        <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] text-slate-400">
                          <span title={formatDateTime(m.createdAt)}>{formatTime(m.createdAt)}</span>
                          {isLastStaffMsg && m.isRead && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold">
                              <CheckCheck size={11} />
                              <span>Khách đã xem</span>
                            </span>
                          )}
                        </div>
                      </div>
                      </React.Fragment>
                    );
                  })
                )}

                {customerTyping && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 italic">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D71920] animate-bounce" />
                    <span>Khách hàng đang nhập...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {showQuickReplies && (
                <div className="p-2.5 bg-white border-t border-slate-200 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-700">Mẫu trả lời nhanh</div>
                  <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => {
                          setDraft(qr);
                          setShowQuickReplies(false);
                        }}
                        className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-[#FCEBEC] hover:text-[#D71920] border border-slate-200 transition"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {pendingImage && (
                <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={pendingImage.imageUrl}
                      alt={pendingImage.fileName}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">{pendingImage.fileName}</div>
                      <div className="text-[11px] text-slate-500">Nhập thêm lời nhắn (tùy chọn) rồi bấm Gửi</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
                    aria-label="Xóa ảnh đính kèm"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadImage}
                />
                <button
                  type="button"
                  disabled={isUploadingImage || isSending}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-lg text-slate-500 hover:text-[#D71920] hover:bg-slate-100 transition"
                  title="Gửi hình ảnh"
                >
                  {isUploadingImage ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickReplies((v) => !v)}
                  className={`p-2 rounded-lg transition ${
                    showQuickReplies
                      ? 'bg-[#FCEBEC] text-[#D71920]'
                      : 'text-slate-500 hover:text-[#D71920] hover:bg-slate-100'
                  }`}
                  title="Mẫu trả lời nhanh"
                >
                  <Sparkles size={16} />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder="Nhập câu trả lời tới khách hàng..."
                  className="flex-1 h-9 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#D71920]"
                />
                <button
                  type="submit"
                  disabled={isSending || (!draft.trim() && !pendingImage)}
                  className="px-4 h-9 rounded-xl bg-[#D71920] hover:bg-[#B9151B] text-white text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-40"
                >
                  {isSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>Gửi</span>
                </button>
              </form>
            </>
          )}
        </div>

        {/* Right column: Customer context panel */}
        <div className="hidden xl:flex xl:col-span-3 bg-white border border-slate-200 rounded-2xl flex-col overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200 font-bold text-xs text-slate-900 uppercase tracking-wider">
            Hồ sơ & Đơn hàng khách
          </div>
          {!customerContext ? (
            <div className="p-5 text-xs text-slate-400">
              Chọn cuộc hội thoại để xem thông tin tài khoản và lịch sử đơn hàng gần đây của khách.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              <div className="space-y-2 pb-3 border-b border-slate-100">
                <div className="font-extrabold text-sm text-slate-900">
                  {customerContext.fullName}
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Mail size={13} className="text-slate-400 shrink-0" />
                  <span className="truncate">{customerContext.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Phone size={13} className="text-slate-400 shrink-0" />
                  <span>{customerContext.phone || 'Chưa cập nhật SĐT'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                  <Clock size={12} className="text-slate-400 shrink-0" />
                  <span>Tham gia: {formatDateTime(customerContext.joinedAt)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <ShoppingBag size={14} className="text-[#D71920]" />
                  <span>Đơn hàng gần nhất ({customerContext.recentOrders.length})</span>
                </div>

                {customerContext.recentOrders.length === 0 ? (
                  <div className="text-[11px] text-slate-400 italic">Khách hàng chưa có đơn hàng nào.</div>
                ) : (
                  <div className="space-y-2">
                    {customerContext.recentOrders.map((ord) => (
                      <button
                        key={ord.orderId}
                        type="button"
                        onClick={() => navigate('/admin?tab=orders')}
                        title="Mở tab Điều phối đơn hàng"
                        className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-[#FCEBEC]/45 border border-slate-200 hover:border-[#D71920]/40 space-y-1 transition"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold font-mono text-[#D71920] text-[11px] inline-flex items-center gap-1">
                            #{ord.orderCode}
                            <ExternalLink size={10} />
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                            {ord.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">{formatDateTime(ord.createdAt)}</span>
                          <span className="font-bold text-slate-900">{formatVND(ord.finalAmount)}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
