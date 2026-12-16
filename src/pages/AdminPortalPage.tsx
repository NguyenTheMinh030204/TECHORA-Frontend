import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AccessibleModal } from '../components/common/AccessibleModal';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Boxes, 
  Package, 
  TicketPercent, 
  Users, 
  MessageSquare, 
  History, 
  ExternalLink, 
  ShieldCheck, 
  Store,
  Menu,
  X,
  Truck,
  RotateCcw,
  FolderTree,
  Award,
  HelpCircle,
  AlertTriangle,
  RefreshCw,
  BellRing,
  Headphones,
  LucideIcon
} from 'lucide-react';

import { portalRealtime, PortalConnectionState, PortalRealtimeEvent } from '../services/portalRealtime';
import { chatRealtime, chatService } from '../services/chatService';
import { useAuthStore } from '../stores/authStore';
import { BrandLogo } from '../components/common/BrandLogo';

// Lazy load từng tab quản trị để giảm bundle tải ban đầu
const PortalDashboardView = lazy(() => import('./portal/PortalDashboardView').then((m) => ({ default: m.PortalDashboardView })));
const PortalOrdersView = lazy(() => import('./portal/PortalOrdersView').then((m) => ({ default: m.PortalOrdersView })));
const PortalInventoryView = lazy(() => import('./portal/PortalInventoryView').then((m) => ({ default: m.PortalInventoryView })));
const PortalProductsView = lazy(() => import('./portal/PortalProductsView').then((m) => ({ default: m.PortalProductsView })));
const PortalPromotionsView = lazy(() => import('./portal/PortalPromotionsView').then((m) => ({ default: m.PortalPromotionsView })));
const PortalUsersView = lazy(() => import('./portal/PortalUsersView').then((m) => ({ default: m.PortalUsersView })));
const PortalReviewsTicketsView = lazy(() => import('./portal/PortalReviewsTicketsView').then((m) => ({ default: m.PortalReviewsTicketsView })));
const PortalAuditLogView = lazy(() => import('./portal/PortalAuditLogView').then((m) => ({ default: m.PortalAuditLogView })));
const PortalCategoriesView = lazy(() => import('./portal/PortalCategoriesView').then((m) => ({ default: m.PortalCategoriesView })));
const PortalBrandsView = lazy(() => import('./portal/PortalBrandsView').then((m) => ({ default: m.PortalBrandsView })));
const PortalShipmentsView = lazy(() => import('./portal/PortalShipmentsView').then((m) => ({ default: m.PortalShipmentsView })));
const PortalReturnRequestsView = lazy(() => import('./portal/PortalReturnRequestsView').then((m) => ({ default: m.PortalReturnRequestsView })));
const PortalFaqManagerView = lazy(() => import('./portal/PortalFaqManagerView').then((m) => ({ default: m.PortalFaqManagerView })));
const PortalLiveChatView = lazy(() => import('./portal/PortalLiveChatView').then((m) => ({ default: m.PortalLiveChatView })));

const PortalTabLoadingFallback: React.FC = () => (
  <div className="bg-white border border-[#E8EDF4] rounded-xl p-10 text-center text-sm text-[#526176]">
    Đang tải dữ liệu phân hệ quản trị...
  </div>
);

type PortalTab = 
  | 'DASHBOARD' 
  | 'ORDERS' 
  | 'SHIPMENTS'
  | 'RETURNS'
  | 'INVENTORY' 
  | 'PRODUCTS' 
  | 'CATEGORIES'
  | 'BRANDS'
  | 'PROMOTIONS' 
  | 'USERS' 
  | 'REVIEWS' 
  | 'LIVE_CHAT'
  | 'FAQS'
  | 'AUDIT';

const VALID_PORTAL_TABS: readonly PortalTab[] = [
  'DASHBOARD',
  'ORDERS',
  'SHIPMENTS',
  'RETURNS',
  'INVENTORY',
  'PRODUCTS',
  'CATEGORIES',
  'BRANDS',
  'PROMOTIONS',
  'USERS',
  'REVIEWS',
  'LIVE_CHAT',
  'FAQS',
  'AUDIT',
];

const ADMIN_ONLY_TABS: readonly PortalTab[] = ['DASHBOARD', 'PROMOTIONS', 'USERS', 'AUDIT'];
const STAFF_ONLY_TABS: readonly PortalTab[] = ['LIVE_CHAT'];

interface ErrorBoundaryProps {
  children: React.ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class PortalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Portal ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-[#FEE2E2]/60 border border-[#FCA5A5] rounded-2xl p-6 text-[#243247] space-y-4">
          <div className="flex items-center gap-3 text-[#DC2626]">
            <AlertTriangle size={24} />
            <h2 className="text-lg font-bold">Đã xảy ra lỗi khi hiển thị giao diện này</h2>
          </div>
          <p className="text-sm text-[#526176]">
            Giao diện gặp sự cố tạm thời khi hiển thị dữ liệu. Vui lòng thử lại hoặc tải lại trang.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#D71920] hover:bg-[#B9151B] text-white font-bold text-xs rounded-xl transition shadow-xs"
            >
              Tải lại trang
            </button>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2 bg-white hover:bg-[#F4F6FA] border border-[#E2E8F0] text-[#334155] font-bold text-xs rounded-xl transition"
            >
              Thử lại màn hình này
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AdminPortalPage: React.FC = () => {
  const { user, isAuthenticated, token, fetchMe } = useAuthStore();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const userRole = user?.role;
  const isAdmin = userRole === 'ADMIN';
  const isStaffOnly = userRole === 'STAFF';
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultTab: PortalTab = isAdmin ? 'DASHBOARD' : 'ORDERS';

  // Đồng bộ activeTab với URL (?tab=...) để reload/F5 giữ nguyên trang và hỗ trợ Back/Forward
  const rawTab = (searchParams.get('tab') || '').trim().toUpperCase() as PortalTab;
  const isValidTab = VALID_PORTAL_TABS.includes(rawTab);
  const activeTab: PortalTab =
    isValidTab &&
    !(isStaffOnly && ADMIN_ONLY_TABS.includes(rawTab)) &&
    !(isAdmin && STAFF_ONLY_TABS.includes(rawTab))
      ? rawTab
      : defaultTab;

  const setActiveTab = (tab: PortalTab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab.toLowerCase());
    setSearchParams(next);
    setUnreadByTab((prev) => {
      if (!prev[tab]) return prev;
      const copy = { ...prev };
      delete copy[tab];
      return copy;
    });
  };

  // State kết nối SSE realtime và thông báo sự kiện mới
  const [sseState, setSseState] = useState<PortalConnectionState>(() => portalRealtime.getState());
  const [realtimeBanner, setRealtimeBanner] = useState<PortalRealtimeEvent | null>(null);
  const [unreadByTab, setUnreadByTab] = useState<Partial<Record<PortalTab, number>>>({});
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  useEffect(() => {
    if (!isAuthenticated || !token || (userRole !== 'ADMIN' && userRole !== 'STAFF')) {
      portalRealtime.stop();
      return;
    }

    portalRealtime.stop();
    portalRealtime.start();
    const unsubState = portalRealtime.subscribeState(setSseState);
    let hideTimer: number | null = null;
    const unsubEvents = portalRealtime.subscribeEvents((evt) => {
      setLastUpdatedAt(new Date());
      setRealtimeBanner(evt);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setRealtimeBanner(null), 5000);

      const targetTab = (evt.domain as PortalTab) || 'ORDERS';
      if (targetTab !== activeTabRef.current && VALID_PORTAL_TABS.includes(targetTab)) {
        setUnreadByTab((prev) => ({
          ...prev,
          [targetTab]: (prev[targetTab] || 0) + 1,
        }));
      }
    });

    return () => {
      unsubState();
      unsubEvents();
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, [isAuthenticated, token, userRole]);

  // Theo dõi tin nhắn Live Chat mới qua SignalR để cập nhật badge tab Trò chuyện (chỉ STAFF)
  useEffect(() => {
    if (!isAuthenticated || !token || userRole !== 'STAFF') {
      return;
    }

    chatRealtime.ensureConnected();
    chatService.getStaffConversations({ page: 1, size: 1 })
      .then((res) => {
        if ((res.totalUnreadForStaff || 0) > 0 && activeTabRef.current !== 'LIVE_CHAT') {
          setUnreadByTab((prev) => ({ ...prev, LIVE_CHAT: res.totalUnreadForStaff }));
        }
      })
      .catch(() => {});

    const unsubChat = chatRealtime.onConversationUpdated((conv) => {
      if (conv.staffUnreadCount > 0 && activeTabRef.current !== 'LIVE_CHAT') {
        setUnreadByTab((prev) => ({
          ...prev,
          LIVE_CHAT: (prev.LIVE_CHAT || 0) + 1,
        }));
      }
    });

    const handleUnreadEvent = (e: Event) => {
      const count = Number((e as CustomEvent<number>).detail || 0);
      setUnreadByTab((prev) => {
        if (count <= 0) {
          if (!prev.LIVE_CHAT) return prev;
          const copy = { ...prev };
          delete copy.LIVE_CHAT;
          return copy;
        }
        if (activeTabRef.current === 'LIVE_CHAT') return prev;
        return { ...prev, LIVE_CHAT: count };
      });
    };
    window.addEventListener('portal:chat-unread', handleUnreadEvent);

    return () => {
      unsubChat();
      window.removeEventListener('portal:chat-unread', handleUnreadEvent);
    };
  }, [isAuthenticated, token, userRole]);

  useEffect(() => {
    return () => {
      portalRealtime.stop();
    };
  }, []);

  const handleManualPortalRefresh = () => {
    setIsManualRefreshing(true);
    setLastUpdatedAt(new Date());
    portalRealtime.triggerManualRefresh();
    window.setTimeout(() => setIsManualRefreshing(false), 600);
  };

  const formattedLastUpdated = lastUpdatedAt.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Chuẩn hóa URL nếu ?tab= không hợp lệ hoặc tài khoản STAFF/ADMIN trỏ vào mục không thuộc vai trò của mình
  useEffect(() => {
    if (
      searchParams.get('tab') &&
      (!isValidTab ||
        (isStaffOnly && ADMIN_ONLY_TABS.includes(rawTab)) ||
        (isAdmin && STAFF_ONLY_TABS.includes(rawTab)))
    ) {
      const next = new URLSearchParams(searchParams);
      next.set('tab', defaultTab.toLowerCase());
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, isValidTab, isStaffOnly, rawTab, defaultTab, setSearchParams]);

  // Kiểm tra lại session khi focus lại tab hoặc định kỳ 20s để phát hiện tài khoản bị khóa
  useEffect(() => {
    if (!isAuthenticated || !token) return;
    fetchMe().catch(() => {});

    const verifySession = () => {
      if (document.visibilityState === 'visible') {
        fetchMe().catch(() => {});
      }
    };
    window.addEventListener('focus', verifySession);
    document.addEventListener('visibilitychange', verifySession);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchMe().catch(() => {});
      }
    }, 20000);

    return () => {
      window.removeEventListener('focus', verifySession);
      document.removeEventListener('visibilitychange', verifySession);
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, token, fetchMe]);

  // Chưa đăng nhập, hết phiên hoặc bị khóa -> đẩy về trang login
  if (!user || !isAuthenticated || !token || user.status === 'LOCKED') {
    return <Navigate to="/auth?redirect=/admin" replace />;
  }

  // Chặn tài khoản CUSTOMER vào Portal, chỉ cho ADMIN và STAFF
  if (user.role !== 'ADMIN' && user.role !== 'STAFF') {
    return <Navigate to="/" replace />;
  }

  interface NavSection {
    sectionTitle: string;
    items: {
      id: PortalTab;
      label: string;
      icon: LucideIcon;
      badge?: string;
      adminOnly?: boolean;
      staffOnly?: boolean;
      description?: string;
    }[];
  }

  const navSections: NavSection[] = [
    {
      sectionTitle: 'Tổng quan & Báo cáo',
      items: [
        { id: 'DASHBOARD', label: 'Tổng quan', icon: LayoutDashboard, adminOnly: true, description: 'Chỉ số tài chính & vận hành' },
      ]
    },
    {
      sectionTitle: 'Đơn hàng & Vận chuyển',
      items: [
        { id: 'ORDERS', label: 'Điều phối đơn hàng', icon: ShoppingCart, description: 'Quy trình xử lý đơn hàng' },
        { id: 'SHIPMENTS', label: 'Quản lý vận đơn', icon: Truck, description: 'Theo dõi giao hàng & sự cố' },
        { id: 'RETURNS', label: 'Đổi trả & Hoàn hàng', icon: RotateCcw, description: 'Biên bản giám định đổi trả 30 ngày' },
      ]
    },
    {
      sectionTitle: 'Danh mục & Tồn kho',
      items: [
        { id: 'INVENTORY', label: 'Kho hàng & Kiểm kê', icon: Boxes, description: 'Tồn kho khả dụng & kiểm kê' },
        { id: 'PRODUCTS', label: 'Sản phẩm & Phiên bản', icon: Package, description: 'Danh mục đa phiên bản, ảnh & thông số' },
        { id: 'CATEGORIES', label: 'Quản lý danh mục', icon: FolderTree, description: 'Phân cấp cây danh mục cha/con' },
        { id: 'BRANDS', label: 'Quản lý thương hiệu', icon: Award, description: 'Hãng đối tác & biểu trưng thương hiệu' },
        { id: 'PROMOTIONS', label: 'Mã giảm giá & Khuyến mãi', icon: TicketPercent, adminOnly: true, description: 'Chương trình chiết khấu' },
      ]
    },
    {
      sectionTitle: 'Hệ thống & Khách hàng',
      items: [
        { id: 'USERS', label: 'Người dùng & Phân quyền', icon: Users, adminOnly: true, description: 'Quản lý tài khoản & vai trò' },
        { id: 'LIVE_CHAT', label: 'Trò chuyện trực tuyến', icon: Headphones, staffOnly: true, description: 'Tư vấn khách hàng qua Live Chat' },
        { id: 'REVIEWS', label: 'Đánh giá & Hỗ trợ', icon: MessageSquare, description: 'Phản hồi & yêu cầu hỗ trợ khách hàng' },
        { id: 'FAQS', label: 'Câu hỏi thường gặp', icon: HelpCircle, description: 'Biên tập câu hỏi trợ giúp khách hàng' },
        { id: 'AUDIT', label: 'Nhật ký hệ thống', icon: History, adminOnly: true, description: 'Lịch sử thao tác quản trị' },
      ]
    }
  ];

  return (
    <div className="admin-portal-theme min-h-screen bg-[#F4F6FA] flex flex-col font-sans text-[#334155] antialiased">
      
      <header className="bg-white text-[#243247] sticky top-0 z-40 border-b border-[#E8EDF4]">
        <div className="w-full px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              className="lg:hidden p-2 text-[#526176] hover:text-[#243247] rounded-lg hover:bg-[#F4F6FA] transition flex-shrink-0"
              aria-label={isMobileSidebarOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              aria-expanded={isMobileSidebarOpen}
            >
              {isMobileSidebarOpen? <X size={20} />: <Menu size={20} />}
            </button>

            <Link to="/" className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0 group min-w-0">
              <BrandLogo />
            </Link>

            <div className="hidden lg:flex items-center gap-2 ml-4 pl-4 border-l border-[#E8EDF4] text-xs text-[#526176]">
              <span className="w-2 h-2 rounded-full bg-[#16A34A]"></span>
              <span className="font-medium text-[#334155]">Phân hệ quản trị & điều phối bán lẻ</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
            {/* Trạng thái SSE realtime & nút làm mới */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold border ${
                  sseState === 'LIVE'
                    ? 'bg-[#DCFCE7] text-[#16A34A] border-[#BBF7D0]'
                    : sseState === 'RECONNECTING'
                    ? 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]'
                    : 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]'
                }`}
                title={
                  sseState === 'LIVE'
                    ? `Kết nối Realtime SSE đang hoạt động (cập nhật: ${formattedLastUpdated})`
                    : `Đang kết nối lại SSE / Polling 10s (cập nhật: ${formattedLastUpdated})`
                }
              >
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    sseState === 'LIVE'
                      ? 'bg-[#16A34A] animate-pulse'
                      : sseState === 'RECONNECTING'
                      ? 'bg-[#D97706] animate-ping'
                      : 'bg-[#64748B]'
                  }`}
                />
                <span className="md:hidden">{sseState === 'LIVE' ? 'Live' : sseState === 'RECONNECTING' ? 'Nối lại' : 'Auto'}</span>
                <span className="hidden md:inline">{sseState === 'LIVE' ? 'Realtime' : sseState === 'RECONNECTING' ? 'Đang nối lại...' : 'Đồng bộ tự động'}</span>
              </span>

              <button
                type="button"
                onClick={handleManualPortalRefresh}
                className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1 text-[11px] font-semibold text-[#526176] hover:text-[#243247] bg-[#F8FAFC] hover:bg-[#F4F6FA] border border-[#E2E8F0] rounded-lg transition cursor-pointer"
                title={`Làm mới dữ liệu ngay (cập nhật lúc ${formattedLastUpdated})`}
                aria-label="Làm mới dữ liệu"
              >
                <RefreshCw size={13} className={isManualRefreshing ? 'animate-spin text-[#D71920]' : ''} />
                <span className="hidden md:inline">Làm mới</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-[#F8FAFC] border border-[#E8EDF4] px-3 py-1.5 rounded-lg text-xs">
              <ShieldCheck size={14} className={userRole === 'ADMIN'? 'text-[#D71920]': 'text-[#2563EB]'} />
              <span className="text-[#8995A6] text-[11px] font-medium">Vai trò:</span>
              <span className={`font-semibold text-[11px] ${
                userRole === 'ADMIN'? 'text-[#243247]': 'text-[#2563EB]'
              }`}>
                {userRole === 'ADMIN'? 'Quản trị viên': 'Nhân viên vận hành'}
              </span>
            </div>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#334155] hover:text-[#243247] bg-white hover:bg-[#F4F6FA] border border-[#E2E8F0] rounded-lg transition"
              title="Mở trang bán hàng"
            >
              <Store size={14} className="text-[#D71920]" />
              <span className="hidden md:inline">Xem cửa hàng</span>
              <ExternalLink size={12} className="text-[#8995A6]" />
            </Link>

            <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-[#E8EDF4]">
              <div className="w-8 h-8 rounded-full bg-[#E8EDF4] border border-[#E2E8F0] text-[#243247] font-bold text-xs flex items-center justify-center">
                {user.fullName.charAt(0)}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-[#243247] line-clamp-1">{user.fullName}</div>
                <div className="text-[10px] text-[#8995A6] font-mono">{user.phone}</div>
              </div>
            </div>
          </div>

        </div>
      </header>

      <div className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 flex gap-6 items-start">
        
        {/* Sidebar desktop */}
        <aside className="w-64 bg-white border border-[#E8EDF4] rounded-xl p-3.5 shadow-[0_1px_2px_rgba(36,50,71,0.04)] flex-shrink-0 hidden lg:block sticky top-20">
          
          <div className="space-y-5">
            {navSections.map((section, idx) => {
              const visibleItems = section.items.filter(
                item => !(isStaffOnly && item.adminOnly) && !(isAdmin && item.staffOnly)
              );
              if (visibleItems.length === 0) return null;

              return (
                <div key={idx} className="space-y-1.5">
                  <div className="text-[10px] font-bold text-[#8995A6] uppercase tracking-wider px-3 py-1">
                    {section.sectionTitle}
                  </div>

                  <nav className="space-y-1">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;

                      return (
                        <button
                          key={item.id}
                          onClick={() => setActiveTab(item.id)}
                          className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors text-left group ${
                            isActive
                              ? 'bg-[#FCEBEC] text-[#D71920] font-bold'
                              : 'text-[#526176] hover:bg-[#F4F6FA] hover:text-[#243247]'
                          }`}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#D71920]"
                            />
                          )}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon size={16} className={`flex-shrink-0 transition-colors ${
                              isActive ? 'text-[#D71920]' : 'text-[#8995A6] group-hover:text-[#334155]'
                            }`} />
                            <span className="truncate">{item.label}</span>
                          </div>

                          {(() => {
                            const unreadCount = unreadByTab[item.id] || 0;
                            const badgeText = unreadCount > 0 ? `+${unreadCount}` : item.badge;
                            if (!badgeText) return null;
                            return (
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold flex-shrink-0 ${
                                unreadCount > 0
                                  ? 'bg-[#D71920] text-white animate-pulse'
                                  : isActive
                                  ? 'bg-[#F3C6C8]/60 text-[#D71920]'
                                  : 'bg-[#E8EDF4] text-[#526176]'
                              }`}>
                                {badgeText}
                              </span>
                            );
                          })()}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Sidebar mobile */}
        <AccessibleModal
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
          label="Menu điều hướng quản trị"
          backdropClassName="bg-[#243247]/45 backdrop-blur-[2px] lg:hidden !justify-start !items-stretch !p-0"
          className="admin-portal-theme w-72 max-w-[85vw] bg-white border-r border-[#E8EDF4] h-full p-5 space-y-4 shadow-elevated overflow-y-auto"
        >
              <div className="flex items-center justify-between pb-3 border-b border-[#E8EDF4] gap-2">
                <div className="flex items-center gap-2 min-w-0 group">
                  <BrandLogo showSubtitle={false} compact />
                </div>
                <button 
                  onClick={() => setIsMobileSidebarOpen(false)} 
                  className="p-1.5 text-[#526176] hover:text-[#243247] rounded-lg hover:bg-[#F4F6FA] transition flex-shrink-0"
                  aria-label="Đóng menu điều hướng"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E8EDF4] rounded-xl p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShieldCheck size={14} className={userRole === 'ADMIN' ? 'text-[#D71920] flex-shrink-0' : 'text-[#2563EB] flex-shrink-0'} />
                    <span className="text-[11px] text-[#8995A6]">Vai trò:</span>
                    <span className={`font-bold text-[11px] truncate ${userRole === 'ADMIN' ? 'text-[#243247]' : 'text-[#2563EB]'}`}>
                      {userRole === 'ADMIN' ? 'Quản trị viên (ADMIN)' : 'Nhân viên (STAFF)'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E8EDF4]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          sseState === 'LIVE'
                            ? 'bg-[#16A34A] animate-pulse'
                            : sseState === 'RECONNECTING'
                            ? 'bg-[#D97706] animate-ping'
                            : 'bg-[#64748B]'
                        }`}
                      />
                      <span className="text-[11px] font-semibold text-[#243247] truncate">
                        {sseState === 'LIVE' ? 'SSE Live' : sseState === 'RECONNECTING' ? 'Đang nối lại SSE' : 'Polling 10s'}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#8995A6] font-mono mt-0.5">
                      Cập nhật: {formattedLastUpdated}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleManualPortalRefresh}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#526176] hover:text-[#243247] bg-white border border-[#E2E8F0] rounded-lg transition flex-shrink-0"
                  >
                    <RefreshCw size={12} className={isManualRefreshing ? 'animate-spin text-[#D71920]' : ''} />
                    <span>Làm mới</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {navSections.map((section, idx) => {
                  const visibleItems = section.items.filter(
                    item => !(isStaffOnly && item.adminOnly) && !(isAdmin && item.staffOnly)
                  );
                  if (visibleItems.length === 0) return null;

                  return (
                    <div key={idx} className="space-y-1">
                      <div className="text-[10px] font-bold text-[#8995A6] uppercase tracking-wider px-2">
                        {section.sectionTitle}
                      </div>
                      <nav className="space-y-1">
                        {visibleItems.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => {
                                setActiveTab(item.id);
                                setIsMobileSidebarOpen(false);
                              }}
                              className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold text-left transition ${
                                isActive
                                  ? 'bg-[#FCEBEC] text-[#D71920] font-bold'
                                  : 'text-[#526176] hover:bg-[#F4F6FA] hover:text-[#243247]'
                              }`}
                            >
                              {isActive && (
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#D71920]"
                                />
                              )}
                              <div className="flex items-center gap-2.5">
                                <Icon size={16} className={isActive ? 'text-[#D71920]' : 'text-[#8995A6]'} />
                                <span>{item.label}</span>
                              </div>
                              {item.badge && (
                                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                                  isActive
                                    ? 'bg-[#F3C6C8]/60 text-[#D71920]'
                                    : 'bg-[#E8EDF4] text-[#526176]'
                                }`}>
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </nav>
                    </div>
                  );
                })}
              </div>
        </AccessibleModal>

        <main className="flex-1 min-w-0">
          {realtimeBanner && (
            <div className="mb-4 px-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl flex items-center justify-between gap-3 text-xs text-[#243247] shadow-[0_1px_2px_rgba(36,50,71,0.05)] animate-in fade-in duration-200">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing size={15} className="text-[#D71920] flex-shrink-0 animate-bounce" />
                <span className="font-semibold truncate">
                  {realtimeBanner.message || `Có cập nhật mới từ hệ thống (${realtimeBanner.domain})`}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {VALID_PORTAL_TABS.includes(realtimeBanner.domain as PortalTab) &&
                  realtimeBanner.domain !== activeTab &&
                  !(isStaffOnly && ADMIN_ONLY_TABS.includes(realtimeBanner.domain as PortalTab)) && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab(realtimeBanner.domain as PortalTab);
                        setRealtimeBanner(null);
                      }}
                      className="px-2.5 py-1 bg-[#D71920] hover:bg-[#B9151B] text-white rounded-lg font-bold text-[11px] transition"
                    >
                      Xem ngay
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setRealtimeBanner(null)}
                  className="p-1 text-[#8995A6] hover:text-[#243247] rounded"
                  aria-label="Đóng thông báo"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          <PortalErrorBoundary key={activeTab}>
            <Suspense fallback={<PortalTabLoadingFallback />}>
              {activeTab === 'DASHBOARD' && isAdmin && <PortalDashboardView />}
              {activeTab === 'ORDERS' && <PortalOrdersView />}
              {activeTab === 'SHIPMENTS' && <PortalShipmentsView />}
              {activeTab === 'RETURNS' && <PortalReturnRequestsView />}
              {activeTab === 'INVENTORY' && <PortalInventoryView />}
              {activeTab === 'PRODUCTS' && <PortalProductsView />}
              {activeTab === 'CATEGORIES' && <PortalCategoriesView />}
              {activeTab === 'BRANDS' && <PortalBrandsView />}
              {activeTab === 'PROMOTIONS' && isAdmin && <PortalPromotionsView />}
              {activeTab === 'USERS' && isAdmin && <PortalUsersView />}
              {activeTab === 'LIVE_CHAT' && isStaffOnly && <PortalLiveChatView />}
              {activeTab === 'REVIEWS' && <PortalReviewsTicketsView />}
              {activeTab === 'FAQS' && <PortalFaqManagerView />}
              {activeTab === 'AUDIT' && isAdmin && <PortalAuditLogView />}
            </Suspense>
          </PortalErrorBoundary>
        </main>

      </div>

    </div>
  );
};
