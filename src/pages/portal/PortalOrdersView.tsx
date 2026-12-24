import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { cleanLogNote } from '../../utils/orderFormatters';
import { useDebounce } from '../../hooks/useDebounce';
import { inventoryService } from '../../services/inventoryService';
import { orderService } from '../../services/orderService';
import { shipmentService } from '../../services/shipmentService';
import { getOrderStatusLabel, getOrderFormTypeLabel, getReturnStatusLabel } from '../../utils/vietnameseLabels';
import { paymentService } from '../../services/paymentService';
import { returnService } from '../../services/returnService';
import { usePortalAutoRefresh } from '../../hooks/usePortalAutoRefresh';
import { useToastStore } from '../../stores/toastStore';
import { OrderDetail, OrderStatus, OrderItemSnapshot, OrderPipelineSummary } from '../../types/order';
import { PortalShipment, PortalReturnRequest, ShipmentStatus } from '../../types/portal';
import { formatVND } from '../../components/common/PriceDisplay';
import { PortalPagination } from '../../components/portal/PortalPagination';
import { PortalCancelOrderModal, PortalRefundModal } from '../../components/portal/PortalOrderModals';
import { AccessibleModal } from '../../components/common/AccessibleModal';
import { 
  Package, 
  Search, 
  CheckCircle2, 
  Clock, 
  Truck, 
  AlertCircle, 
  XCircle, 
  FileText, 
  RotateCcw,
  Check,
  ChevronRight,
  ChevronLeft,
  Eye,
  Filter,
  Printer,
  Sparkles,
  Calendar,
  X,
  CreditCard,
  User,
  Phone,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Boxes,
  HelpCircle,
  ExternalLink
} from 'lucide-react';

// Pipeline trạng thái đơn hàng
const STATUS_PIPELINE: { key: OrderStatus; label: string; badgeClass: string; desc: string }[] = [
  { 
    key: 'PENDING', 
    label: 'Đang xử lý', 
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    desc: 'Hệ thống đang điều phối Saga qua Kafka (Trừ kho, thanh toán)'
  },
  { 
    key: 'PENDING_PAYMENT', 
    label: 'Chờ thanh toán', 
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    desc: 'Chờ khách quét mã QR thanh toán (Khóa giữ chỗ tồn kho 30 phút)'
  },
  { 
    key: 'WAITING_CONFIRMATION', 
    label: 'Chờ xác nhận', 
    badgeClass: 'bg-[#FEF3C7] text-[#D97706] border-amber-200',
    desc: 'Đơn COD mới tạo, chờ điện thoại thoại xác minh và duyệt đơn'
  },
  { 
    key: 'CONFIRMED', 
    label: 'Đã xác nhận', 
    badgeClass: 'bg-[#DBEAFE] text-[#2563EB] border-[#BFDBFE]',
    desc: 'Đã duyệt xác nhận đơn, chuyển lệnh đóng gói cho thủ kho'
  },
  { 
    key: 'PREPARING', 
    label: 'Đang chuẩn bị hàng', 
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    desc: 'Kho đang chuẩn bị hàng, đóng gói và đã đẩy sang bảng Vận đơn'
  },
  { 
    key: 'PICKED_UP', 
    label: 'Đã lấy hàng', 
    badgeClass: 'bg-[#DBEAFE] text-[#2563EB] border-[#BFDBFE]',
    desc: 'Bưu tá đã lấy hàng từ kho thành công'
  },
  { 
    key: 'SHIPPING', 
    label: 'Đang giao hàng', 
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    desc: 'Bưu tá đang giao kiện hàng tới địa chỉ người nhận'
  },
  { 
    key: 'DELIVERED', 
    label: 'Đã giao hàng', 
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    desc: 'Đã giao hàng tới khách, đang chờ xác nhận hoàn tất thanh toán/thu tiền COD'
  },
  { 
    key: 'RETURNING', 
    label: 'Đang hoàn về', 
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    desc: 'Giao hàng thất bại, kiện hàng đang được bưu tá hoàn về kho'
  },
  { 
    key: 'COMPLETED', 
    label: 'Hoàn tất', 
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    desc: 'Giao hàng thành công, thu đủ tiền COD, chính thức ghi nhận doanh thu thuần'
  },
  { 
    key: 'CANCELLED', 
    label: 'Đã hủy', 
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    desc: 'Đơn bị hủy bởi khách hoặc giao thất bại lập phiếu hoàn kho'
  }
];

const PAYMENT_STATUS_MAP: Record<string, { label: string; badgeClass: string }> = {
  PAID: { label: 'Đã thanh toán', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PENDING: { label: 'Chờ thanh toán', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  CUSTOMER_CONFIRMED: { label: 'Đã báo CK', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300 font-bold' },
  CUSTOMER_NOTIFIED: { label: 'Đã báo CK', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300 font-bold' },
  UNPAID: { label: 'Chưa thanh toán', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
  REFUND_PENDING: { label: 'Chờ hoàn tiền', badgeClass: 'bg-orange-100 text-orange-800 border-orange-300 font-bold' },
  REFUNDED: { label: 'Đã hoàn tiền', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  PARTIALLY_REFUNDED: { label: 'Hoàn tiền 1 phần', badgeClass: 'bg-[#FEF3C7] text-[#D97706] border-amber-200' },
  CANCELLED: { label: 'Đã hủy TT', badgeClass: 'bg-slate-100 text-slate-500 border-slate-200' }
};

const SHIPMENT_STATUS_MAP: Record<string, { label: string; badgeClass: string; desc: string }> = {
  NONE: { 
    label: 'Chưa đẩy vận đơn', 
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
    desc: 'Đơn hàng đang xử lý, chưa đẩy sang Bảng Vận đơn'
  },
  PREPARING: { 
    label: 'Đang chuẩn bị hàng', 
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-300',
    desc: 'Đã đẩy sang vận đơn, kho đang chuẩn bị đóng gói'
  },
  WAITING_PICKUP: { 
    label: 'Đang chuẩn bị hàng', 
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-300',
    desc: 'Đang chuẩn bị hàng'
  },
  PENDING: { 
    label: 'Đang chuẩn bị hàng', 
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-300',
    desc: 'Đang chuẩn bị hàng'
  },
  PICKED_UP: { 
    label: 'Đã lấy hàng', 
    badgeClass: 'bg-[#DBEAFE] text-[#2563EB] border-[#BFDBFE]',
    desc: 'Bưu tá đã lấy hàng từ kho vật lý thành công'
  },
  IN_TRANSIT: { 
    label: 'Đang giao hàng', 
    badgeClass: 'bg-teal-50 text-[#0D9488] border-teal-200',
    desc: 'Kiện hàng đang trên đường giao tới người nhận'
  },
  DELIVERED: { 
    label: 'Giao thành công', 
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-300',
    desc: 'Khách hàng đã nhận thiết bị thành công'
  },
  DELIVERY_FAILED: { 
    label: 'Giao thất bại', 
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-300',
    desc: 'Bưu tá giao hàng không thành công'
  },
  PICKUP_FAILED: { 
    label: 'Giao thất bại', 
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-300',
    desc: 'Lấy hàng không thành công'
  },
  FAILED: { 
    label: 'Giao thất bại', 
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-300',
    desc: 'Giao hàng không thành công'
  }
};

const EXTRA_HISTORY_STATUS_LABELS: Record<string, string> = {
  PACKING: 'Đang đóng gói',
  RETURN_REQUESTED: 'Yêu cầu đổi trả',
  RETURNED: 'Đã hoàn hàng',
  EXPIRED: 'Hết hạn thanh toán',
};

const getHistoryStatusLabel = (status?: string): string => {
  if (!status) return 'Cập nhật trạng thái';
  const key = status.trim().toUpperCase();
  const fromPipeline = STATUS_PIPELINE.find((s) => s.key === key);
  if (fromPipeline) return fromPipeline.label;
  if (SHIPMENT_STATUS_MAP[key]) return SHIPMENT_STATUS_MAP[key].label;
  if (PAYMENT_STATUS_MAP[key]) return PAYMENT_STATUS_MAP[key].label;
  return EXTRA_HISTORY_STATUS_LABELS[key] || status;
};

const formatHistoryNote = (note?: string): string => {
  const cleaned = cleanLogNote(note || '');
  return cleaned.replace(
    /\b(PENDING_PAYMENT|WAITING_CONFIRMATION|CONFIRMED|PREPARING|PICKED_UP|SHIPPING|RETURNING|COMPLETED|CANCELLED|DELIVERED|DELIVERY_FAILED|PICKUP_FAILED|IN_TRANSIT|RETURN_REQUESTED|RETURNED|REFUNDED|PACKING)\b/g,
    (match) => getHistoryStatusLabel(match)
  );
};

const canAdminConfirmPayment = (order: OrderDetail): boolean =>
  order.status === 'PENDING_PAYMENT' &&
  (order.paymentStatus === 'PENDING' ||
    order.paymentStatus === 'UNPAID' ||
    order.paymentStatus === 'CUSTOMER_CONFIRMED' ||
    order.paymentStatus === 'CUSTOMER_NOTIFIED') &&
  (order.paymentMethod === 'BANK_TRANSFER' ||
    order.paymentMethod === 'SIMULATED_TRANSFER' ||
    order.status === 'PENDING_PAYMENT');

export const PortalOrdersView: React.FC = () => {
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [shipments, setShipments] = useState<PortalShipment[]>([]);
  const [returnRequests, setReturnRequests] = useState<PortalReturnRequest[]>([]);
  const [pipelineSummary, setPipelineSummary] = useState<OrderPipelineSummary | null>(null);
  const [packImeiModal, setPackImeiModal] = useState<{
    mode: 'PREPARE' | 'PACK_EXPORT';
    order: OrderDetail;
    items: Array<{
      orderItemId: number;
      variantId: number;
      productName: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      color?: string | null;
      rom?: string | null;
      availableImeis: string[];
    }>;
    selectedByVariant: Record<number, string[]>;
    searchByVariant: Record<number, string>;
    isSubmitting: boolean;
  } | null>(null);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [totalBackendOrders, setTotalBackendOrders] = useState<number | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const handleDateFromChange = (value: string) => {
    const clamped = value && value > todayStr ? todayStr : value;
    setDateFrom(clamped);
    if (clamped && dateTo && clamped > dateTo) {
      setDateTo(clamped);
    }
  };

  const handleDateToChange = (value: string) => {
    const clamped = value && value > todayStr ? todayStr : value;
    setDateTo(clamped);
    if (clamped && dateFrom && clamped < dateFrom) {
      setDateFrom(clamped);
    }
  };

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [bulkActionFeedback, setBulkActionFeedback] = useState<string | null>(null);

  const [viewDetailModal, setViewDetailModal] = useState<OrderDetail | null>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<'OVERVIEW' | 'ITEMS' | 'LOGS' | 'SHIPMENT' | 'RETURNS'>('OVERVIEW');

  const [cancelModal, setCancelModal] = useState<OrderDetail | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('Khách hàng thay đổi nhu cầu mua sắm');
  const [customCancelReason, setCustomCancelReason] = useState<string>('');

  const [refundModal, setRefundModal] = useState<OrderDetail | null>(null);
  const [refundTxRef, setRefundTxRef] = useState<string>('');
  const [refundNote, setRefundNote] = useState<string>('');
  const [refundSubmitting, setRefundSubmitting] = useState<boolean>(false);

  const [mb04Modal, setMb04Modal] = useState<OrderDetail | null>(null);
  const [mb04Reason, setMb04Reason] = useState('Khách hàng từ chối nhận (Đổi ý, không lấy máy)');
  const [mb04SealCondition, setMb04SealCondition] = useState<'INTACT' | 'DAMAGED'>('INTACT');

  const [viewFormModal, setViewFormModal] = useState<{ type: 'ORDER' | 'CONFIRM' | 'EXPORT' | 'RETURN'; order: OrderDetail } | null>(null);



  // Tải danh sách đơn hàng phân trang server cùng vận đơn & đổi trả
  const loadAdminOrders = useCallback(async () => {
    const trimmedSearch = debouncedSearch.trim();
    const isUnfilteredQuery =
      selectedStatus === 'ALL' && selectedPaymentStatus === 'ALL' && !trimmedSearch;

    const [ordersResult, returnsResult, shipmentsResult] = await Promise.allSettled([
      orderService.getAdminOrders({
        page: currentPage,
        size: pageSize,
        status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
        paymentStatus: selectedPaymentStatus !== 'ALL' ? selectedPaymentStatus : undefined,
        search: trimmedSearch || undefined,
        fromDate: dateFrom || undefined,
        toDate: dateTo || undefined,
      }),
      returnService.getAdminReturns({ page: 1, limit: 100 }),
      shipmentService.getAdminShipments({ page: 1, size: 100, status: 'ALL' }),
    ]);

    if (ordersResult.status === 'fulfilled' && Array.isArray(ordersResult.value?.content)) {
      const totalElements =
        typeof ordersResult.value.totalElements === 'number'
          ? ordersResult.value.totalElements
          : ordersResult.value.content.length;
      setOrders(ordersResult.value.content);
      setPipelineSummary(ordersResult.value.pipelineSummary ?? null);
      setTotalItems(totalElements);
      if (isUnfilteredQuery) {
        setTotalBackendOrders(totalElements);
      }
    } else if (ordersResult.status === 'rejected') {
      console.warn('[PortalOrdersView] loadAdminOrders error', ordersResult.reason);
    }

    if (returnsResult.status === 'fulfilled' && Array.isArray(returnsResult.value?.items)) {
      setReturnRequests(returnsResult.value.items);
    } else if (returnsResult.status === 'rejected') {
      console.warn('[PortalOrdersView] loadAdminReturns error', returnsResult.reason);
    }

    if (shipmentsResult.status === 'fulfilled' && Array.isArray(shipmentsResult.value?.content)) {
      setShipments(shipmentsResult.value.content);
    } else if (shipmentsResult.status === 'rejected') {
      console.warn('[PortalOrdersView] loadAdminShipments error', shipmentsResult.reason);
    }
  }, [currentPage, pageSize, selectedStatus, selectedPaymentStatus, debouncedSearch, dateFrom, dateTo]);

  useEffect(() => {
    loadAdminOrders();
  }, [loadAdminOrders]);

  usePortalAutoRefresh({
    domains: ['ORDERS', 'SHIPMENTS', 'RETURNS'],
    onRefresh: loadAdminOrders,
    paused: Boolean(cancelModal || refundModal || mb04Modal || viewFormModal || viewDetailModal),
  });

  // Đồng bộ lại đơn đang mở trong modal khi danh sách cập nhật
  useEffect(() => {
    if (viewDetailModal) {
      const refreshed = orders.find(o => o.orderId === viewDetailModal.orderId);
      if (refreshed) {
        setViewDetailModal(refreshed);
      }
    }
  }, [orders]);

  const getShipmentForOrder = (order: OrderDetail): PortalShipment | undefined => {
    return shipments.find(s => 
      s.orderCode === order.orderCode || 
      Number(s.orderId) === Number(order.orderId) ||
      (order.trackingCode && s.trackingCode === order.trackingCode)
    );
  };

  // Tính trạng thái đơn hiệu lực (đồng bộ theo tiến trình vận đơn)
  const getEffectiveOrderStatus = (order: OrderDetail): OrderStatus => {
    if (
      order.status === 'COMPLETED' ||
      order.status === 'CANCELLED' ||
      order.status === 'RETURNING' ||
      order.status === 'DELIVERED'
    ) {
      return order.status;
    }
    const sh = getShipmentForOrder(order);
    if (sh?.status === 'DELIVERED') {
      return 'DELIVERED';
    }
    if (sh?.status === 'IN_TRANSIT' && (order.status === 'PREPARING' || order.status === 'PICKED_UP' || order.status === 'CONFIRMED')) {
      return 'SHIPPING';
    }
    if (sh?.status === 'PICKED_UP' && (order.status === 'CONFIRMED' || order.status === 'PREPARING')) {
      return 'PICKED_UP';
    }
    return order.status;
  };

  const getReturnRequestForOrder = (order: OrderDetail): PortalReturnRequest | undefined => {
    return returnRequests.find(r => r.orderId === order.orderId || r.orderCode === order.orderCode);
  };

  // Tính trạng thái giao vận hiển thị theo quy tắc nghiệp vụ
  const resolveShipmentStatus = (order: OrderDetail): string => {
    const sh = getShipmentForOrder(order);
    if (sh) return sh.status;

    // 2. Quy tắc nghiệp vụ: Khi đơn chưa chuẩn bị hàng thì chưa đẩy sang vận đơn
    if (order.status === 'WAITING_CONFIRMATION' || order.status === 'PENDING_PAYMENT' || order.status === 'CONFIRMED' || order.status === 'PENDING') {
      return 'NONE';
    }

    if (order.status === 'PREPARING') return 'PREPARING';
    if (order.status === 'PICKED_UP') return 'PICKED_UP';
    if (order.status === 'SHIPPING') return 'IN_TRANSIT';
    if (order.status === 'DELIVERED' || order.status === 'COMPLETED') return 'DELIVERED';
    if (order.status === 'RETURNING' || order.status === 'CANCELLED') return 'DELIVERY_FAILED';
    return 'NONE';
  };

  const pipelineCounts = useMemo<Record<OrderStatus, number>>(() => {
    const counts: Record<OrderStatus, number> = {
      PENDING: 0,
      PENDING_PAYMENT: 0,
      WAITING_CONFIRMATION: 0,
      CONFIRMED: 0,
      PREPARING: 0,
      PICKED_UP: 0,
      SHIPPING: 0,
      DELIVERED: 0,
      RETURNING: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    if (pipelineSummary) {
      counts.PENDING = Number(pipelineSummary.pending ?? 0);
      counts.PENDING_PAYMENT = Number(pipelineSummary.pendingPayment ?? 0);
      counts.WAITING_CONFIRMATION = Number(pipelineSummary.waitingConfirmation ?? 0);
      counts.CONFIRMED = Number(pipelineSummary.confirmed ?? 0);
      counts.PREPARING = Number(pipelineSummary.preparing ?? 0);
      counts.PICKED_UP = Number(pipelineSummary.pickedUp ?? 0);
      counts.SHIPPING = Number(pipelineSummary.shipping ?? 0);
      counts.DELIVERED = Number(pipelineSummary.delivered ?? 0);
      counts.RETURNING = Number(pipelineSummary.returning ?? 0);
      counts.COMPLETED = Number(pipelineSummary.completed ?? 0);
      counts.CANCELLED = Number(pipelineSummary.cancelled ?? 0);
      return counts;
    }
    for (const o of orders) {
      const effectiveStatus = getEffectiveOrderStatus(o);
      counts[effectiveStatus] = (counts[effectiveStatus] || 0) + 1;
    }
    return counts;
  }, [orders, shipments, pipelineSummary]);

  const metrics = useMemo(() => {
    const pipelineTotal = pipelineSummary
      ? pipelineSummary.totalOrders ?? Object.values(pipelineCounts).reduce((sum, count) => sum + count, 0)
      : null;
    const totalCount = pipelineTotal ?? totalBackendOrders ?? totalItems;
    const waitingConfirmation = pipelineCounts.WAITING_CONFIRMATION + pipelineCounts.PENDING;
    const inProcess =
      pipelineCounts.CONFIRMED +
      pipelineCounts.PREPARING +
      pipelineCounts.PICKED_UP +
      pipelineCounts.SHIPPING +
      pipelineCounts.DELIVERED;
    const completed = pipelineCounts.COMPLETED;
    const cancelled = pipelineCounts.CANCELLED;
    const totalRevenue =
      typeof pipelineSummary?.completedRevenue === 'number'
        ? pipelineSummary.completedRevenue
        : orders
            .filter(
              o =>
                getEffectiveOrderStatus(o) === 'COMPLETED' &&
                o.paymentStatus !== 'UNPAID' &&
                o.paymentStatus !== 'REFUNDED' &&
                o.paymentStatus !== 'CANCELLED'
            )
            .reduce((sum, o) => sum + o.totalAmount, 0);

    return {
      totalCount,
      waitingConfirmation,
      inProcess,
      completed,
      cancelled,
      totalRevenue
    };
  }, [orders, shipments, pipelineCounts, pipelineSummary, totalBackendOrders, totalItems]);

  // Lọc cục bộ bổ sung (tìm kiếm / khoảng ngày) trên trang hiện tại do backend trả về
  const filteredOrders = useMemo(() => {
    const list = orders.filter(order => {
      const q = searchTerm.trim().toLowerCase();
      if (q) {
        const matchCode = order.orderCode.toLowerCase().includes(q);
        const matchName = order.recipientName.toLowerCase().includes(q);
        const matchPhone = order.recipientPhone.toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchPhone) return false;
      }

      if (selectedPaymentStatus !== 'ALL' && order.paymentStatus !== selectedPaymentStatus) {
        return false;
      }

      if (dateFrom) {
        const orderDateStr = order.createdAt.slice(0, 10);
        if (orderDateStr < dateFrom) return false;
      }
      if (dateTo) {
        const orderDateStr = order.createdAt.slice(0, 10);
        if (orderDateStr > dateTo) return false;
      }

      return true;
    });

    // Luôn sắp xếp đơn hàng mới nhất lên đầu danh sách (createdAt DESC, orderId DESC)
    return list.sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime() || 0;
      const timeB = new Date(b.createdAt).getTime() || 0;
      if (timeB !== timeA) return timeB - timeA;
      return (Number(b.orderId) || 0) - (Number(a.orderId) || 0);
    });
  }, [orders, searchTerm, selectedPaymentStatus, dateFrom, dateTo]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, selectedStatus, selectedPaymentStatus, dateFrom, dateTo, pageSize]);

  const paginationTotalItems = totalItems;
  const paginatedOrders = filteredOrders;

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedStatus('ALL');
    setSelectedPaymentStatus('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const handleToggleSelectRow = (orderId: number) => {
    setSelectedOrderIds(prev => 
      prev.includes(orderId)? prev.filter(id => id!== orderId): [...prev, orderId]
    );
  };

  const isAllCurrentSelected = paginatedOrders.length > 0 && paginatedOrders.every(o => selectedOrderIds.includes(o.orderId));
  const isIndeterminate = paginatedOrders.some(o => selectedOrderIds.includes(o.orderId)) &&!isAllCurrentSelected;

  const handleToggleSelectAllCurrent = () => {
    if (isAllCurrentSelected) {
      const currentIds = paginatedOrders.map(o => o.orderId);
      setSelectedOrderIds(prev => prev.filter(id =>!currentIds.includes(id)));
    } else {
      const currentIds = paginatedOrders.map(o => o.orderId);
      setSelectedOrderIds(prev => Array.from(new Set([...prev,...currentIds])));
    }
  };

  const handleTransition = async (orderId: number, nextStatus: OrderStatus) => {
    try {
      let apiSuccess = false;
      let apiMsg = '';
      const targetOrder = orders.find(o => o.orderId === orderId);
      const existingCarrier = targetOrder?.carrier || (targetOrder ? getShipmentForOrder(targetOrder)?.carrier : undefined);

      if (nextStatus === 'CONFIRMED') {
        const res = await orderService.confirmOrder(orderId, { carrier: existingCarrier || 'Giao Hàng Nhanh (GHN)', note: 'Duyệt xác nhận đơn hàng MB02' });
        apiSuccess = res.success;
        apiMsg = res.message;
      }
      else if (nextStatus === 'PREPARING') {
        const reqs = await orderService.getOrderImeiRequirements(orderId).catch(() => []);
        const needsImei = reqs.filter(
          (r) => r.trackImei && (r.assignedImeis?.length || 0) < (r.quantity || 1)
        );
        if (needsImei.length > 0 && targetOrder) {
          const selectedByVariant: Record<number, string[]> = {};
          needsImei.forEach((r) => {
            selectedByVariant[r.variantId] = (r.availableImeis || []).slice(0, r.quantity || 1);
          });
          setPackImeiModal({
            mode: 'PREPARE',
            order: targetOrder,
            items: needsImei.map((r) => ({
              orderItemId: r.orderItemId,
              variantId: r.variantId,
              productName: r.productName,
              sku: r.sku,
              quantity: r.quantity,
              unitPrice: Number(r.unitPrice || 0),
              color: r.color,
              rom: r.rom,
              availableImeis: r.availableImeis || [],
            })),
            selectedByVariant,
            searchByVariant: {},
            isSubmitting: false,
          });
          return;
        }
        const res = await orderService.prepareOrder(orderId);
        apiSuccess = res.success;
        apiMsg = res.message;
      }
      else if (nextStatus === 'SHIPPING') {
        try {
          const res = await orderService.packExportOrder(orderId, {
            packageWeightGrams: 650,
            exportNote: 'Đã dán niêm phong bảo hành và bọc bóng khí 4 lớp',
            assignedShipper: existingCarrier || undefined
          });
          apiSuccess = res?.success ?? true;
          apiMsg = res?.message || '';
        } catch (packErr: any) {
          const msg = String(packErr?.message || '');
          if (msg.toLowerCase().includes('imei') && targetOrder) {
            const reqs = await orderService.getOrderImeiRequirements(orderId).catch(() => []);
            const needsImei = reqs.filter((r) => r.trackImei);
            const selectedByVariant: Record<number, string[]> = {};
            needsImei.forEach((r) => {
              selectedByVariant[r.variantId] = (r.availableImeis || []).slice(0, r.quantity || 1);
            });
            setPackImeiModal({
              mode: 'PACK_EXPORT',
              order: targetOrder,
              items: needsImei.map((r) => ({
                orderItemId: r.orderItemId,
                variantId: r.variantId,
                productName: r.productName,
                sku: r.sku,
                quantity: r.quantity,
                unitPrice: Number(r.unitPrice || 0),
                color: r.color,
                rom: r.rom,
                availableImeis: r.availableImeis || [],
              })),
              selectedByVariant,
              searchByVariant: {},
              isSubmitting: false,
            });
            return;
          }
          throw packErr;
        }
      }
      // Đồng bộ hoàn tất giao hàng xuống Vận đơn Backend
      else if (nextStatus === 'COMPLETED') {
        const ship = shipments.find(s => s.orderId === orderId);
        if (!ship?.shipmentId) {
          throw new Error('Không tìm thấy mã vận đơn trên hệ thống để xác nhận giao hàng.');
        }
        const shipRes = await shipmentService.updateShipmentStatus(ship.shipmentId, {
          status: 'DELIVERED',
          codCollected: true,
          note: 'Xác nhận giao hàng thành công & thu tiền COD từ Bảng Đơn hàng'
        });
        apiSuccess = shipRes?.success ?? true;
        apiMsg = shipRes?.message || 'Đã xác nhận giao hàng thành công & thu tiền COD!';
      }

      if (!apiSuccess) {
        throw new Error(apiMsg || 'Không thể cập nhật trạng thái đơn hàng trên máy chủ.');
      }

      setBulkActionFeedback(`✓ ${apiMsg || `Đã chuyển đơn hàng sang trạng thái ${nextStatus}!`}`);
      setTimeout(() => setBulkActionFeedback(null), 4000);
      await loadAdminOrders();
    } catch (err: any) {
      console.error('[handleTransition] error', err);
      useToastStore.getState().showToast(err?.response?.data?.message || err?.message || 'Lỗi khi cập nhật trạng thái đơn hàng.', 'error');
    }
  };

  const handleAdminConfirmPayment = async (order: OrderDetail) => {
    try {
      const res = await orderService.adminConfirmPayment(
        order.orderId,
        `Admin xác nhận đã nhận đủ tiền chuyển khoản cho đơn hàng #${order.orderCode}`
      );
      if (!res || !res.success) {
        useToastStore.getState().showToast(res?.message || `Không thể xác nhận thanh toán đơn #${order.orderCode}.`, 'error');
        return;
      }

      setOrders(prev => prev.map(o => o.orderId === order.orderId ? {
        ...o,
        paymentStatus: 'PAID',
        status: o.status === 'PENDING_PAYMENT' ? 'WAITING_CONFIRMATION' : o.status
      } : o));

      if (viewDetailModal && viewDetailModal.orderId === order.orderId) {
        setViewDetailModal((prev: any) => prev ? {
          ...prev,
          paymentStatus: 'PAID',
          status: prev.status === 'PENDING_PAYMENT' ? 'WAITING_CONFIRMATION' : prev.status
        } : null);
      }

      setBulkActionFeedback(`✓ ${res.message || `Đã xác nhận thanh toán đơn #${order.orderCode} thành công!`}`);
      setTimeout(() => setBulkActionFeedback(null), 4000);
      loadAdminOrders();
    } catch (err: any) {
      useToastStore.getState().showToast(err?.response?.data?.message || err?.message || `Lỗi khi xác nhận thanh toán đơn #${order.orderCode}.`, 'error');
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelModal) return;
    const finalReason = customCancelReason.trim()? customCancelReason.trim(): cancelReason;

    try {
      const ok = await orderService.cancelOrder(cancelModal.orderCode, finalReason, 'Quản trị viên (Admin)');
      if (ok) {
        const isPaid =
          cancelModal.paymentStatus === 'PAID' ||
          cancelModal.paymentStatus === 'CUSTOMER_CONFIRMED' ||
          cancelModal.paymentStatus === 'CUSTOMER_NOTIFIED';
        setBulkActionFeedback(
          isPaid
            ? `✓ Đã hủy đơn #${cancelModal.orderCode}, giải phóng kho và tạo yêu cầu hoàn tiền (Chờ hoàn tiền)!`
            : `✓ Đã hủy đơn hàng #${cancelModal.orderCode} và giải phóng tồn kho thành công!`
        );
        setTimeout(() => setBulkActionFeedback(null), 3500);
        loadAdminOrders();
      } else {
        useToastStore.getState().showToast('Không thể hủy đơn hàng này.', 'error');
      }
    } catch (err: any) {
      useToastStore.getState().showToast(err?.message || 'Không thể hủy đơn hàng này.', 'error');
    } finally {
      setCancelModal(null);
      setCustomCancelReason('');
    }
  };

  const handleResolveRefund = async (approved: boolean) => {
    if (!refundModal || refundSubmitting) return;
    setRefundSubmitting(true);
    try {
      const res = await orderService.adminResolveRefund(refundModal.orderId, {
        approved,
        transactionRef: refundTxRef.trim() || undefined,
        note: refundNote.trim() || undefined,
      });
      if (!res.success) {
        useToastStore.getState().showToast(res.message || 'Xử lý hoàn tiền thất bại.', 'error');
        return;
      }
      setBulkActionFeedback(
        `✓ ${res.message || (approved ? `Đã xác nhận hoàn tiền đơn #${refundModal.orderCode}!` : `Đã đóng yêu cầu hoàn tiền đơn #${refundModal.orderCode}!`)}`
      );
      setTimeout(() => setBulkActionFeedback(null), 4000);
      setRefundModal(null);
      setRefundTxRef('');
      setRefundNote('');
      loadAdminOrders();
    } catch (err: any) {
      useToastStore.getState().showToast(err?.message || 'Lỗi khi xử lý hoàn tiền.', 'error');
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleConfirmMb04 = async () => {
    if (!mb04Modal) return;
    const isRestock = mb04SealCondition === 'INTACT';
    if (mb04Modal.status === 'RETURNING' || !(mb04Modal as any).returnId) {
      try {
        const res = await orderService.receiveReturnOrder(mb04Modal.orderId, mb04Reason, mb04SealCondition);
        if (res && res.success) {
          setBulkActionFeedback(
            res.message ||
              (isRestock
                ? `✓ Đã lập phiếu MB04 nhập lại tồn khả dụng và chuyển đơn #${mb04Modal.orderCode} sang Đã hủy!`
                : `✓ Đã lập phiếu MB04 chuyển sang kho kiểm định/thanh lý và chuyển đơn #${mb04Modal.orderCode} sang Đã hủy!`)
          );
          setTimeout(() => setBulkActionFeedback(null), 4000);
          await loadAdminOrders();
          if (viewDetailModal?.orderId === mb04Modal.orderId) {
            setViewDetailModal(null);
          }
          setMb04Modal(null);
        } else {
          useToastStore.getState().showToast(res?.message || 'Không thể xử lý nhận hàng hoàn kho MB04.', 'error');
        }
      } catch (err: any) {
        useToastStore.getState().showToast(err?.response?.data?.message || err?.message || 'Lỗi khi ký duyệt hoàn kho MB04.', 'error');
      }
      return;
    }

    const returnId = (mb04Modal as any).returnId;
    try {
      await returnService.inspectReturn(returnId, {
        status: isRestock ? 'APPROVED' : 'REJECTED',
        inspectionResult: mb04Reason || (isRestock ? 'Máy nguyên seal, đủ điều kiện nhập kho bán lẻ' : 'Rách seal / hư hỏng hộp'),
        refundAmount: isRestock ? Number(mb04Modal.totalAmount || 0) : 0,
        restockItems: isRestock
          ? (mb04Modal.items || [])
              .filter(i => i.variantId)
              .map(i => ({ variantId: Number(i.variantId), quantity: Number(i.quantity || 1) }))
          : undefined,
        rejectReason: isRestock ? undefined : (mb04Reason || 'Rách seal / hư hỏng hộp'),
      });
      setBulkActionFeedback(`✓ Đã lập phiếu hoàn kho và ${isRestock ? 'nhập lại tồn kho bán lẻ' : 'từ chối nhập kho'} thành công!`);
      setTimeout(() => setBulkActionFeedback(null), 4000);
      loadAdminOrders();
      setMb04Modal(null);
    } catch (err: any) {
      useToastStore.getState().showToast(err?.response?.data?.message || err?.message || 'Lỗi khi ký duyệt hoàn kho MB04.', 'error');
    }
  };

  // Mở modal kiểm định ngoại quan MB04 cho đơn đang hoàn về
  const handleReceiveReturn = (order: OrderDetail) => {
    setMb04Reason(order.cancelReason || 'Khách hàng từ chối nhận (Đổi ý, không lấy máy)');
    setMb04SealCondition('INTACT');
    setMb04Modal(order);
  };

  const handleBulkApprove = async (targetStatus: OrderStatus, actionName: string) => {
    if (selectedOrderIds.length === 0) return;

    let successCount = 0;
    let failCount = 0;

    for (const orderId of selectedOrderIds) {
      const order = orders.find(o => o.orderId === orderId);
      if (!order) continue;

      try {
        let calledBackend = false;
        const existingCarrier = order.carrier || getShipmentForOrder(order)?.carrier;
        if (targetStatus === 'CONFIRMED' && order.status === 'WAITING_CONFIRMATION') {
          await orderService.confirmOrder(orderId, { carrier: existingCarrier || 'Giao Hàng Nhanh (GHN)', note: 'Duyệt xác nhận đơn hàng MB02' });
          calledBackend = true;
        } else if (targetStatus === 'SHIPPING' && (order.status === 'PREPARING' || order.status === 'PICKED_UP')) {
          await orderService.packExportOrder(orderId, {
            packageWeightGrams: 650,
            exportNote: 'Đã dán niêm phong bảo hành và bọc bóng khí 4 lớp',
            assignedShipper: existingCarrier || undefined
          });
          calledBackend = true;
        } else if (targetStatus === 'COMPLETED' && order.status === 'SHIPPING') {
          const ship = shipments.find(s => s.orderCode === order.orderCode || s.orderId === order.orderId);
          if (!ship?.shipmentId) {
            failCount++;
            continue;
          }
          await shipmentService.updateShipmentStatus(ship.shipmentId, {
            status: 'DELIVERED',
            codCollected: true,
            note: 'Duyệt hoàn tất giao hàng & thu tiền COD từ Bảng Đơn hàng'
          });
          calledBackend = true;
        }

        if (!calledBackend) {
          failCount++;
          continue;
        }

        successCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) {
      setBulkActionFeedback(`✓ Đã ${actionName} thành công cho ${successCount} đơn hàng!${failCount > 0? ` (${failCount} đơn không đủ điều kiện chuyển bước)`: ''}`);
      setTimeout(() => setBulkActionFeedback(null), 4000);
      setSelectedOrderIds([]);
      loadAdminOrders();
    } else {
      useToastStore.getState().showToast('Không thể thực hiện cho các đơn đã chọn vì không phù hợp với quy trình hoặc lỗi xác thực.', 'warning');
    }
  };

  const handleBulkStepForward = async () => {
    if (selectedOrderIds.length === 0) return;

    let processedCount = 0;
    for (const orderId of selectedOrderIds) {
      const order = orders.find(o => o.orderId === orderId);
      if (!order) continue;

      let nextStatus: OrderStatus | null = null;
      if (order.status === 'WAITING_CONFIRMATION') nextStatus = 'CONFIRMED';
      else if (order.status === 'CONFIRMED') nextStatus = 'PREPARING';
      else if (order.status === 'PREPARING' || order.status === 'PICKED_UP') nextStatus = 'SHIPPING';
      else if (order.status === 'SHIPPING') nextStatus = 'COMPLETED';

      if (nextStatus) {
        try {
          const existingCarrier = order.carrier || getShipmentForOrder(order)?.carrier;
          if (nextStatus === 'CONFIRMED') {
            await orderService.confirmOrder(orderId, { carrier: existingCarrier || 'Giao Hàng Nhanh (GHN)', note: 'Duyệt xác nhận đơn hàng MB02' });
          } else if (nextStatus === 'PREPARING') {
            await orderService.prepareOrder(orderId);
          } else if (nextStatus === 'SHIPPING') {
            await orderService.packExportOrder(orderId, {
              packageWeightGrams: 650,
              exportNote: 'Đã dán niêm phong bảo hành và bọc bóng khí 4 lớp',
              assignedShipper: existingCarrier || undefined
            });
          } else if (nextStatus === 'COMPLETED') {
            const ship = shipments.find(s => s.orderCode === order.orderCode || s.orderId === order.orderId);
            if (!ship?.shipmentId) continue;
            await shipmentService.updateShipmentStatus(ship.shipmentId, {
              status: 'DELIVERED',
              codCollected: true,
              note: 'Duyệt hoàn tất giao hàng & thu tiền COD từ Bảng Đơn hàng'
            });
          }
          processedCount++;
        } catch {
          // Dừng tăng bộ đếm nếu backend từ chối
        }
      }
    }

    if (processedCount > 0) {
      setBulkActionFeedback(`✓ Đã tự động duyệt bước tiếp theo cho ${processedCount} đơn hàng!`);
      setTimeout(() => setBulkActionFeedback(null), 4000);
      setSelectedOrderIds([]);
      loadAdminOrders();
    } else {
      useToastStore.getState().showToast('Không thể duyệt bước tiếp theo cho các đơn hàng đã chọn.', 'warning');
    }
  };

  const selectedWaitingCount = orders.filter(o => selectedOrderIds.includes(o.orderId) && o.status === 'WAITING_CONFIRMATION').length;
  const selectedPreparingCount = orders.filter(o => selectedOrderIds.includes(o.orderId) && (o.status === 'PREPARING' || o.status === 'PICKED_UP')).length;

  return (
    <div className="space-y-6 relative pb-20">
      
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Quản lý đơn hàng
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-primary font-mono">
                Điều phối
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Tiếp nhận, xử lý và điều phối luồng đơn hàng từ xác nhận đơn, đóng gói, xuất kho đến hoàn tất chốt doanh thu hoặc hoàn kho theo thời gian thực.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <div className="text-xs text-slate-600 font-medium px-3 py-1.5 bg-slate-100 rounded-xl border border-slate-200">
              Hiển thị: <strong className="text-slate-900 font-bold">{paginatedOrders.length}</strong> / {paginationTotalItems} đơn
            </div>
            <button
              onClick={() => handleResetFilters()}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
              title="Khôi phục mặc định bộ lọc"
            >
              <RotateCcw size={13} />
              <span>Làm mới bộ lọc</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tổng đơn hàng</p>
              <p className="text-2xl font-black text-slate-900 mt-1 font-mono">{metrics.totalCount}</p>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Doanh số đã chốt: <strong className="text-emerald-600 font-bold">{formatVND(metrics.totalRevenue)}</strong>
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
              <Package size={20} />
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-primary uppercase tracking-wider">Chờ xác nhận </p>
              <p className="text-2xl font-black text-primary mt-1 font-mono">{metrics.waitingConfirmation}</p>
              <span className="text-[10px] text-blue-500/80 mt-0.5 block">
                Cần gọi điện xác nhận
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-red-50 text-primary flex items-center justify-center flex-shrink-0">
              <Clock size={20} />
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-cyan-600 uppercase tracking-wider">Đang xử lý & Giao</p>
              <p className="text-2xl font-black text-cyan-700 mt-1 font-mono">{metrics.inProcess}</p>
              <span className="text-[10px] text-cyan-500/80 mt-0.5 block">
                Đóng gói & Vận chuyển 
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center flex-shrink-0">
              <Truck size={20} />
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Đã hoàn thành</p>
              <p className="text-2xl font-black text-emerald-700 mt-1 font-mono">{metrics.completed}</p>
              <span className="text-[10px] text-emerald-500/80 mt-0.5 block">
                Giao TC • Đã chốt doanh thu thuần
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>
      </div>

      {bulkActionFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2 shadow-xs animate-in fade-in duration-200">
          <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
          <span>{bulkActionFeedback}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3.5">
        
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          
          <div className="md:col-span-5 relative">
            <input
              type="text"
              placeholder="Tìm theo mã đơn, người nhận, số điện thoại..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-8 text-xs focus:bg-white focus:outline-none focus:border-primary font-medium transition"
            />
            <Search size={14} className="text-slate-400 absolute left-3 top-2.5" />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs focus:bg-white focus:outline-none focus:border-primary font-semibold transition text-slate-800 cursor-pointer"
            >
              <option value="ALL">Tất cả trạng thái đơn ({metrics.totalCount})</option>
              {STATUS_PIPELINE.map(st => {
                const count = pipelineCounts[st.key] ?? 0;
                return (
                  <option key={st.key} value={st.key}>
                    {st.label} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-4 flex items-center gap-1.5">
            <div className="relative flex-1">
              <input
                type="date"
                value={dateFrom}
                max={dateTo && dateTo < todayStr ? dateTo : todayStr}
                onChange={(e) => handleDateFromChange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-2 text-[11px] focus:bg-white focus:outline-none focus:border-primary font-medium text-slate-700"
                title="Từ ngày"
              />
            </div>
            <span className="text-slate-400 text-xs">→</span>
            <div className="relative flex-1">
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                max={todayStr}
                onChange={(e) => handleDateToChange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-2 text-[11px] focus:bg-white focus:outline-none focus:border-primary font-medium text-slate-700"
                title="Đến ngày"
              />
            </div>
          </div>

        </div>

      </div>

      {selectedOrderIds.length > 0 && (
        <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 w-max max-w-[calc(100vw-2rem)] bg-[#243247]/95 text-white backdrop-blur-md px-3.5 sm:px-5 py-3 rounded-2xl shadow-xl border border-[#334155] flex flex-col md:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 text-xs animate-in slide-in-from-bottom-5 duration-300">
          <div className="flex items-center gap-3">
            <span className="w-6 h-6 rounded-full bg-[#D71920] text-white flex items-center justify-center text-[11px] font-mono font-bold">
              {selectedOrderIds.length}
            </span>
            <span className="font-bold whitespace-nowrap">
              Đã chọn <span className="text-[#93C5FD]">{selectedOrderIds.length}</span> đơn hàng
            </span>
          </div>

          <div className="h-4 w-px bg-slate-700 hidden md:block" />

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleBulkApprove('CONFIRMED', 'duyệt xác nhận ')}
              disabled={selectedWaitingCount === 0}
              className="px-3 py-1.5 bg-primary hover:bg-primary-deep disabled:opacity-40 disabled:cursor-not-allowed text-on-ink-button font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm"
              title="Duyệt các đơn Chờ xác nhận được chọn sang Đã xác nhận "
            >
              <Check size={14} />
              <span>Duyệt đơn ({selectedWaitingCount})</span>
            </button>

            <button
              onClick={() => handleBulkApprove('SHIPPING', 'xuất kho bàn giao vận chuyển ')}
              disabled={selectedPreparingCount === 0}
              className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm"
              title="Xuất kho thực tế các đơn đã đóng gói hoàn tất"
            >
              <Truck size={14} />
              <span>Xuất kho ({selectedPreparingCount})</span>
            </button>

            <button
              onClick={handleBulkStepForward}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow-sm"
              title="Tự động duyệt bước kế tiếp hợp lệ cho từng đơn được chọn"
            >
              <Sparkles size={14} />
              <span>Duyệt bước kế tiếp</span>
            </button>

            <button
              onClick={() => setSelectedOrderIds([])}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition text-[11px] font-semibold border border-slate-700"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/90 text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-200/80 tracking-wider">
              <tr>
                <th className="p-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllCurrentSelected}
                    ref={el => { if (el) el.indeterminate = isIndeterminate; }}
                    onChange={handleToggleSelectAllCurrent}
                    className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer accent-blue-600"
                    title={isAllCurrentSelected? "Bỏ chọn tất cả trên trang này": "Chọn tất cả đơn trên trang này"}
                  />
                </th>
                <th className="p-3.5">Mã đơn & Ngày đặt</th>
                <th className="p-3.5">Khách hàng / Người nhận</th>
                <th className="p-3.5">Sản phẩm snapshot</th>
                <th className="p-3.5 text-right">Tổng thanh toán</th>
                <th className="p-3.5">Thanh toán</th>
                <th className="p-3.5 text-center">Trạng thái đơn</th>
                <th className="p-3.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    <Package size={36} className="mx-auto mb-2 opacity-40 text-slate-500" />
                    <p className="font-bold text-slate-700 text-sm">Không tìm thấy đơn hàng nào</p>
                    <p className="text-xs text-slate-400 mt-1">Vui lòng thử điều chỉnh bộ lọc hoặc từ khóa tìm kiếm.</p>
                    <button
                      onClick={handleResetFilters}
                      className="mt-3 px-3 py-1.5 bg-red-50 text-primary rounded-xl text-xs font-bold hover:bg-red-100 transition inline-flex items-center gap-1.5"
                    >
                      <RotateCcw size={12} />
                      <span>Đặt lại bộ lọc</span>
                    </button>
                  </td>
                </tr>
              ): (
                paginatedOrders.map(order => {
                  const effectiveStatus = getEffectiveOrderStatus(order);
                  const statusObj = STATUS_PIPELINE.find(s => s.key === effectiveStatus) || STATUS_PIPELINE[0];
                  const paymentObj = PAYMENT_STATUS_MAP[order.paymentStatus] || PAYMENT_STATUS_MAP.UNPAID;
                  const shipmentStatus = resolveShipmentStatus(order);
                  const shipmentObj = SHIPMENT_STATUS_MAP[shipmentStatus] || SHIPMENT_STATUS_MAP.PENDING;
                  const shipmentRecord = getShipmentForOrder(order);
                  const isChecked = selectedOrderIds.includes(order.orderId);

                  const primaryItem: OrderItemSnapshot | undefined = order.items[0];
                  const otherItemsCount = order.items.length - 1;

                  const formattedDate = new Date(order.createdAt).toLocaleDateString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                  });
                  const formattedTime = new Date(order.createdAt).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit'
                  });

                  return (
                    <tr 
                      key={order.orderId} 
                      className={`transition-colors ${isChecked? 'bg-red-50/50': 'hover:bg-slate-50/70'}`}
                    >
                      <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectRow(order.orderId)}
                          className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer accent-blue-600"
                        />
                      </td>

                      <td className="p-3.5 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setViewDetailModal(order);
                            setActiveDetailTab('OVERVIEW');
                          }}
                          className="font-mono text-primary hover:text-blue-800 font-extrabold text-xs block text-left group flex items-center gap-1"
                          title="Nhấn để mở chi tiết đơn hàng"
                        >
                          <span>#{order.orderCode}</span>
                          <ChevronRight size={13} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                        <span className="text-[11px] text-slate-400 font-mono block mt-0.5">
                          {formattedTime} • {formattedDate}
                        </span>
                        {(order.trackingCode || shipmentRecord?.trackingCode) && (
                          <span className="text-[10px] text-primary font-mono block font-semibold mt-0.5" title="Mã vận đơn bưu cục">
                            VĐ: {order.trackingCode || shipmentRecord?.trackingCode}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <strong className="text-slate-900 block text-xs">{order.recipientName}</strong>
                        <span className="font-mono text-[11px] text-slate-500 block">{order.recipientPhone}</span>
                        <p className="text-[11px] text-slate-400 line-clamp-1 max-w-[180px] mt-0.5" title={order.shippingAddress}>
                          {order.shippingAddress}
                        </p>
                      </td>

                      <td className="p-3.5 max-w-xs">
                        {primaryItem? (
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center">
                              {primaryItem.imageUrl? (
                                <img 
                                  src={primaryItem.imageUrl} 
                                  alt={primaryItem.productNameSnapshot} 
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                              ): (
                                <Package size={16} className="text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold text-slate-800 truncate" title={primaryItem.productNameSnapshot}>
                                {primaryItem.productNameSnapshot}
                              </p>
                              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono">
                                <span>{primaryItem.colorSnapshot}{primaryItem.romSnapshot ? ` - ${primaryItem.romSnapshot}` : ''}</span>
                                <span>•</span>
                                <span className="font-bold text-slate-700">SL: {primaryItem.quantity}</span>
                              </div>
                              {otherItemsCount > 0 && (
                                <span 
                                  onClick={() => {
                                    setViewDetailModal(order);
                                    setActiveDetailTab('ITEMS');
                                  }}
                                  className="text-[10px] text-primary hover:underline font-bold cursor-pointer inline-block mt-0.5"
                                >
                                  +{otherItemsCount} sản phẩm khác
                                </span>
                              )}
                            </div>
                          </div>
                        ): (
                          <span className="text-slate-400 italic">Không có mặt hàng</span>
                        )}
                      </td>

                      <td className="p-3.5 text-right whitespace-nowrap">
                        <strong className="font-extrabold text-slate-900 block tabular-nums text-xs">
                          {formatVND(order.totalAmount)}
                        </strong>
                        {order.voucherDiscount > 0? (
                          <span className="text-[10px] text-emerald-600 font-semibold block">
                            Voucher -{formatVND(order.voucherDiscount)}
                          </span>
                        ): (
                          <span className="text-[10px] text-slate-400 block">
                            Tạm tính: {formatVND(order.subtotal)}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 whitespace-nowrap">
                        <span className="block text-[11px] font-medium text-slate-700">
                          {order.paymentMethod === 'COD'? 'Tiền mặt (COD)': 'Chuyển khoản QR'}
                        </span>
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border mt-0.5 ${paymentObj.badgeClass}`}>
                          {paymentObj.label}
                        </span>
                      </td>

                      <td className="p-3.5 text-center whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusObj.badgeClass}`}>
                          {statusObj.label}
                        </span>
                        {order.cancelReason && (
                          <span className="block text-[10px] text-rose-500 truncate max-w-[120px] mt-0.5" title={order.cancelReason}>
                            {order.cancelReason}
                          </span>
                        )}
                        {order.returnStatus === 'REJECTED' && (
                          <span className="block text-[10px] text-rose-600 font-semibold mt-0.5" title={order.returnRejectReason}>
                            Hoàn trả thất bại
                          </span>
                        )}
                        {order.returnStatus === 'APPROVED' && (
                          <span className="block text-[10px] text-emerald-600 font-semibold mt-0.5">
                            Đã duyệt đổi trả
                          </span>
                        )}
                        {(order.returnStatus === 'PENDING' || order.returnStatus === 'INSPECTING') && (
                          <span className="block text-[10px] text-purple-600 font-semibold mt-0.5">
                            Đang xử lý đổi trả
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          
                          <button
                            onClick={() => {
                              setViewDetailModal(order);
                              setActiveDetailTab('OVERVIEW');
                            }}
                            className="p-1.5 text-slate-600 hover:text-primary hover:bg-slate-100 rounded-lg transition"
                            title="Xem chi tiết toàn bộ hồ sơ đơn hàng (A-G)"
                          >
                            <Eye size={15} />
                          </button>

                          {/* Nút Xác nhận TT: hiển thị khi đơn PENDING_PAYMENT và paymentStatus là PENDING / CUSTOMER_NOTIFIED / UNPAID */}
                          {canAdminConfirmPayment(order) && (
                            <button
                              onClick={() => handleAdminConfirmPayment(order)}
                              className={`px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition ${
                                order.paymentStatus === 'CUSTOMER_CONFIRMED' || order.paymentStatus === 'CUSTOMER_NOTIFIED' ? 'animate-pulse' : ''
                              }`}
                              title={
                                order.paymentStatus === 'UNPAID'
                                  ? 'Xác nhận đã nhận tiền chuyển khoản thủ công (khách chưa bấm báo CK)'
                                  : 'Khách hàng đã xác nhận chuyển khoản qua QR! Bấm để duyệt và ghi nhận đã nhận tiền.'
                              }
                            >
                              <Check size={12} />
                              <span>Xác nhận TT</span>
                            </button>
                          )}
                          {/* Khi khách hàng CHƯA bấm chuyển khoản (paymentStatus === 'UNPAID') */}
                          {(order.status === 'PENDING_PAYMENT' && order.paymentStatus === 'UNPAID') && (
                            <span 
                              className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200 flex items-center gap-1 cursor-default"
                              title="Khách hàng đang quét mã QR và chưa nhấn 'Tôi đã chuyển khoản'"
                            >
                              <Clock size={10} className="text-amber-500" />
                              <span>Chờ khách CK</span>
                            </span>
                          )}
                          {order.status === 'PENDING_PAYMENT' && (
                            <button
                              onClick={() => {
                                setCancelModal(order);
                                setCancelReason('Hết hạn thanh toán / Khách hủy đơn');
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Hủy đơn hàng"
                            >
                              <XCircle size={15} />
                            </button>
                          )}

                          {/* 2. PENDING (Saga) -> chỉ hiển thị trạng thái xử lý & cho phép hủy nếu kẹt */}
                          {order.status === 'PENDING' && (
                            <>
                              <span
                                className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-md text-[10px] font-bold inline-flex items-center gap-1"
                                title="Hệ thống đang xử lý Saga tạo đơn, chưa thể duyệt xác nhận"
                              >
                                <Clock size={11} className="text-amber-600" />
                                <span>Đang xử lý</span>
                              </span>
                              <button
                                onClick={() => {
                                  setCancelModal(order);
                                  setCancelReason('Khách hàng yêu cầu hủy đơn');
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hủy đơn hàng"
                              >
                                <XCircle size={15} />
                              </button>
                            </>
                          )}

                          {order.status === 'WAITING_CONFIRMATION' && (
                            <>
                              <button
                                onClick={() => handleTransition(order.orderId, 'CONFIRMED')}
                                className="px-2.5 py-1 bg-primary hover:bg-primary-deep text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition"
                                title="Xác nhận đơn hàng, chuyển sang Đã xác nhận"
                              >
                                <Check size={12} />
                                <span>Xác nhận</span>
                              </button>
                              <button
                                onClick={() => {
                                  setCancelModal(order);
                                  setCancelReason('Khách hàng yêu cầu hủy đơn');
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hủy đơn hàng"
                              >
                                <XCircle size={15} />
                              </button>
                            </>
                          )}

                          {effectiveStatus === 'CONFIRMED' && (
                            <>
                              <button
                                onClick={() => handleTransition(order.orderId, 'PREPARING')}
                                className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition"
                                title="Chuẩn bị hàng và tự động đẩy sang Bảng Vận đơn"
                              >
                                <Boxes size={12} />
                                <span>Chuẩn bị hàng</span>
                              </button>
                              <button
                                onClick={() => {
                                  setCancelModal(order);
                                  setCancelReason('Khách hàng yêu cầu hủy đơn');
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hủy đơn hàng"
                              >
                                <XCircle size={15} />
                              </button>
                            </>
                          )}

                          {/* 4. PREPARING: Đang chuẩn bị hàng -> Đã đẩy sang bảng vận đơn (vẫn cho hủy trước khi bàn giao shipper lấy hàng) */}
                          {effectiveStatus === 'PREPARING' && (
                            <>
                              <span 
                                className="px-2 py-0.5 bg-purple-50 border border-purple-200 text-purple-700 rounded-md text-[10px] font-bold inline-flex items-center gap-1 shadow-xs"
                                title={`Đang chuẩn bị hàng. Đã đẩy sang Bảng Vận đơn (${order.trackingCode || shipmentRecord?.trackingCode || 'Đã cấp VĐ'}).`}
                              >
                                <Boxes size={11} className="text-purple-600" />
                                <span>Đã đẩy Vận đơn</span>
                              </span>
                              <button
                                onClick={() => {
                                  setCancelModal(order);
                                  setCancelReason('Khách hàng yêu cầu hủy đơn trước khi xuất kho');
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                title="Hủy đơn hàng (chưa xuất kho / chưa bàn giao shipper)"
                              >
                                <XCircle size={15} />
                              </button>
                            </>
                          )}

                          {order.paymentStatus === 'REFUND_PENDING' && (
                            <button
                              onClick={() => {
                                setRefundModal(order);
                                setRefundTxRef('');
                                setRefundNote('');
                              }}
                              className="px-2.5 py-1 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition"
                              title="Xác nhận đã chuyển khoản hoàn tiền hoặc đóng yêu cầu nếu chưa nhận tiền"
                            >
                              <RotateCcw size={12} />
                              <span>Hoàn tiền</span>
                            </button>
                          )}

                          {effectiveStatus === 'PICKED_UP' && (
                            <span 
                              className="px-2 py-0.5 bg-red-50 border border-red-200 text-primary rounded-md text-[10px] font-bold inline-flex items-center gap-1 shadow-xs"
                              title="Bưu tá đã lấy hàng từ kho, tiến trình do Quản lý Vận đơn xử lý"
                            >
                              <Truck size={11} className="text-primary" />
                              <span>Đã lấy hàng (VĐ)</span>
                            </span>
                          )}

                          {effectiveStatus === 'SHIPPING' && (
                            <span 
                              className="px-2 py-0.5 bg-cyan-50 border border-cyan-200 text-cyan-700 rounded-md text-[10px] font-bold inline-flex items-center gap-1 shadow-xs"
                              title="Bưu tá đang giao hàng, tiến trình do Quản lý Vận đơn xử lý"
                            >
                              <Truck size={11} className="text-cyan-600" />
                              <span>Đang giao (VĐ)</span>
                            </span>
                          )}

                          {effectiveStatus === 'DELIVERED' && (
                            <span
                              className="px-2 py-0.5 bg-teal-50 border border-teal-200 text-teal-700 rounded-md text-[10px] font-bold inline-flex items-center gap-1"
                              title="Đã giao hàng tới khách, đang chờ xác nhận hoàn tất thanh toán COD"
                            >
                              <CheckCircle2 size={11} className="text-teal-600" />
                              <span>Đã giao</span>
                            </span>
                          )}

                          {effectiveStatus === 'RETURNING' && (
                            <button
                              onClick={() => handleReceiveReturn(order)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition animate-pulse"
                              title="Thủ kho kiểm tra kiện hàng từ bưu tá, nhập lại tồn kho MB04 và hoàn tất hủy đơn"
                            >
                              <Boxes size={12} />
                              <span>Nhận hàng hoàn</span>
                            </button>
                          )}

                          {effectiveStatus === 'COMPLETED' && (
                            <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-md text-[10px] font-bold inline-flex items-center gap-1">
                              <CheckCircle2 size={11} className="text-emerald-600" />
                              <span>Đã hoàn tất</span>
                            </span>
                          )}

                          {effectiveStatus === 'CANCELLED' && (
                            <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 text-slate-500 rounded-md text-[10px] font-bold inline-flex items-center gap-1">
                              <XCircle size={11} className="text-slate-400" />
                              <span>Đã hủy</span>
                            </span>
                          )}

                          <button
                            onClick={() => {
                              const formType = (order.status === 'WAITING_CONFIRMATION' || order.status === 'PENDING' || order.status === 'PENDING_PAYMENT') ? 'ORDER' :
                                               (order.status === 'CONFIRMED' || order.status === 'PREPARING' || order.status === 'PICKED_UP') ? 'CONFIRM' :
                                               (order.status === 'SHIPPING' || order.status === 'DELIVERED' || order.status === 'COMPLETED') ? 'EXPORT' : 'RETURN';
                              setViewFormModal({ type: formType, order });
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                            title="Xem và in biểu mẫu MB số hóa"
                          >
                            <FileText size={14} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PortalPagination
          currentPage={currentPage}
          totalItems={paginationTotalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[10, 20, 50]}
        />
      </div>

      {/* Drawer chi tiết đơn hàng */}
      <AccessibleModal
        isOpen={Boolean(viewDetailModal)}
        onClose={() => setViewDetailModal(null)}
        labelledBy="portal-order-detail-title"
        backdropClassName="bg-slate-900/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
        className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200/90 text-xs flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        {viewDetailModal && (() => {
        const order = viewDetailModal;
        const effectiveStatus = getEffectiveOrderStatus(order);
        const statusObj = STATUS_PIPELINE.find(s => s.key === effectiveStatus) || STATUS_PIPELINE[0];
        const paymentObj = PAYMENT_STATUS_MAP[order.paymentStatus] || PAYMENT_STATUS_MAP.UNPAID;
        const shipmentRecord = getShipmentForOrder(order);
        const returnRecord = getReturnRequestForOrder(order);
        const shipmentStatus = resolveShipmentStatus(order);
        const shipmentObj = SHIPMENT_STATUS_MAP[shipmentStatus] || SHIPMENT_STATUS_MAP.PENDING;

        return (
          <>
              <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 flex-shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-red-100 text-primary flex items-center justify-center font-bold flex-shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 id="portal-order-detail-title" className="text-base font-black text-slate-900 uppercase tracking-tight truncate">
                        Đơn hàng #{order.orderCode}
                      </h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusObj.badgeClass}`}>
                        {statusObj.label}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Khởi tạo lúc: {new Date(order.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setViewFormModal({ type: 'ORDER', order })}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-[11px] flex items-center gap-1 transition shadow-xs"
                    title="Xem đơn đặt hàng trực tuyến"
                  >
                    <span>Đơn hàng</span>
                  </button>
                  <button
                    onClick={() => setViewFormModal({ type: 'CONFIRM', order })}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-[11px] flex items-center gap-1 transition shadow-xs"
                    title="Xem phiếu xác nhận đơn hàng"
                  >
                    <span>Xác nhận</span>
                  </button>
                  <button
                    onClick={() => setViewFormModal({ type: 'EXPORT', order })}
                    className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-[11px] flex items-center gap-1 transition shadow-xs"
                    title="Xem phiếu xuất kho"
                  >
                    <span>Xuất kho</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Đóng"
                    onClick={() => setViewDetailModal(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition ml-1"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 px-5 border-b border-slate-200 bg-white flex-shrink-0 overflow-x-auto no-scrollbar">
                <button
                  onClick={() => setActiveDetailTab('OVERVIEW')}
                  className={`py-3 px-3 font-bold text-xs border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
                    activeDetailTab === 'OVERVIEW'? 'border-blue-600 text-primary': 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Package size={14} />
                  <span>Tổng quan đơn hàng</span>
                </button>

                <button
                  onClick={() => setActiveDetailTab('ITEMS')}
                  className={`py-3 px-3 font-semibold text-xs border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
                    activeDetailTab === 'ITEMS'? 'border-blue-600 text-primary': 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Boxes size={14} />
                  <span>Danh sách sản phẩm ({order.items.length})</span>
                </button>

                <button
                  onClick={() => setActiveDetailTab('SHIPMENT')}
                  className={`py-3 px-3 font-semibold text-xs border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
                    activeDetailTab === 'SHIPMENT'? 'border-blue-600 text-primary': 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Truck size={14} />
                  <span>Vận chuyển</span>
                </button>

                <button
                  onClick={() => setActiveDetailTab('LOGS')}
                  className={`py-3 px-3 font-semibold text-xs border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
                    activeDetailTab === 'LOGS'? 'border-blue-600 text-primary': 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Clock size={14} />
                  <span>Lịch sử trạng thái</span>
                </button>

                <button
                  onClick={() => setActiveDetailTab('RETURNS')}
                  className={`py-3 px-3 font-semibold text-xs border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
                    activeDetailTab === 'RETURNS'? 'border-blue-600 text-primary': 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <RotateCcw size={14} />
                  <span>Đổi trả & Hoàn kho</span>
                  {(returnRecord || order.cancelReason?.includes('RETURN')) && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                  )}
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 flex-1">
                
                {/* Tab tổng quan đơn hàng */}
                {(activeDetailTab === 'OVERVIEW' || activeDetailTab === 'ITEMS') && (
                  <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-500 block">Tổng quan vận hành</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <strong className="text-sm font-extrabold text-slate-900 font-mono">#{order.orderCode}</strong>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusObj.badgeClass}`}>
                            {statusObj.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Thao tác xác nhận tiền: hiển thị khớp bảng cho PENDING / UNPAID / CUSTOMER_NOTIFIED khi đơn PENDING_PAYMENT */}
                        {canAdminConfirmPayment(order) && (
                          <button
                            onClick={() => handleAdminConfirmPayment(order)}
                            className={`px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition ${
                              order.paymentStatus === 'CUSTOMER_CONFIRMED' || order.paymentStatus === 'CUSTOMER_NOTIFIED' ? 'animate-pulse' : ''
                            }`}
                            title={
                              order.paymentStatus === 'UNPAID'
                                ? 'Xác nhận đã nhận tiền chuyển khoản thủ công (khách chưa bấm báo CK)'
                                : 'Khách hàng đã báo chuyển khoản thành công. Bấm để xác nhận tiền đã vào tài khoản!'
                            }
                          >
                            <Check size={14} />
                            <span>Xác nhận đã nhận tiền</span>
                          </button>
                        )}
                        {(order.status === 'PENDING_PAYMENT' && order.paymentStatus === 'UNPAID') && (
                          <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium border border-slate-200 flex items-center gap-1.5">
                            <Clock size={13} className="text-amber-500" />
                            <span>Chờ khách quét QR & báo CK</span>
                          </span>
                        )}
                        {order.status === 'PENDING_PAYMENT' && (
                          <button
                            onClick={() => {
                              setCancelModal(order);
                              setCancelReason('Khách hàng yêu cầu hủy đơn');
                            }}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition"
                          >
                            Hủy đơn
                          </button>
                        )}

                        {order.status === 'PENDING' && (
                          <>
                            <span className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold border border-amber-200 flex items-center gap-1.5">
                              <Clock size={13} className="text-amber-600" />
                              <span>Đang xử lý</span>
                            </span>
                            <button
                              onClick={() => {
                                setCancelModal(order);
                                setCancelReason('Khách hàng yêu cầu hủy đơn');
                              }}
                              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition"
                            >
                              Hủy đơn
                            </button>
                          </>
                        )}

                        {order.status === 'WAITING_CONFIRMATION' && (
                          <>
                            <button
                              onClick={() => handleTransition(order.orderId, 'CONFIRMED')}
                              className="px-3 py-1.5 bg-primary hover:bg-primary-deep text-white rounded-xl font-bold text-xs flex items-center gap-1 shadow-xs transition"
                            >
                              <Check size={14} />
                              <span>Xác nhận đơn</span>
                            </button>
                            <button
                              onClick={() => {
                                setCancelModal(order);
                                setCancelReason('Khách hàng yêu cầu hủy đơn');
                              }}
                              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition"
                            >
                              Hủy đơn
                            </button>
                          </>
                        )}

                        {effectiveStatus === 'CONFIRMED' && (
                          <>
                            <button
                              onClick={() => handleTransition(order.orderId, 'PREPARING')}
                              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-xs flex items-center gap-1 shadow-xs transition"
                            >
                              <Boxes size={14} />
                              <span>Chuẩn bị hàng & Đẩy VĐ</span>
                            </button>
                            <button
                              onClick={() => {
                                setCancelModal(order);
                                setCancelReason('Khách hàng yêu cầu hủy đơn');
                              }}
                              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition"
                            >
                              Hủy đơn
                            </button>
                          </>
                        )}

                        {(effectiveStatus === 'PREPARING' || effectiveStatus === 'PICKED_UP' || effectiveStatus === 'SHIPPING') && (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 text-primary rounded-xl text-xs font-semibold">
                            <Truck size={13} className="text-primary" />
                            <span>
                              {effectiveStatus === 'PREPARING'? 'Đang chuẩn bị hàng (Đã đẩy Vận đơn)':
                               effectiveStatus === 'PICKED_UP'? 'Bưu tá đã lấy hàng từ kho':
                               'Bưu tá đang giao hàng'} ({order.trackingCode || shipmentRecord?.trackingCode || 'Đã cấp mã VĐ'})
                            </span>
                          </div>
                        )}

                        {order.status === 'RETURNING' && (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 border border-orange-200 text-orange-700 rounded-xl text-xs font-semibold">
                              <RotateCcw size={13} className="text-orange-600" />
                              <span>Đang hoàn về ({order.trackingCode || shipmentRecord?.trackingCode || 'Vận đơn'})</span>
                            </div>
                            <button
                              onClick={() => handleReceiveReturn(order)}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
                              title="Thủ kho kiểm tra kiện hàng, nhập lại tồn kho MB04 và hoàn tất hủy đơn"
                            >
                              <Boxes size={14} />
                              <span>Nhận hàng hoàn kho & Hủy đơn</span>
                            </button>
                          </div>
                        )}

                        {effectiveStatus === 'DELIVERED' && (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 border border-teal-200 text-teal-700 rounded-xl text-xs font-semibold">
                            <CheckCircle2 size={13} className="text-teal-600" />
                            <span>Đã giao hàng</span>
                          </div>
                        )}

                        {effectiveStatus === 'COMPLETED' && (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            <span>Đơn hàng đã hoàn tất</span>
                          </div>
                        )}

                        {effectiveStatus === 'CANCELLED' && (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold">
                            <XCircle size={13} className="text-slate-400" />
                            <span>Đơn hàng đã hủy</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">Thời gian tạo:</span>
                        <strong className="text-slate-800 font-mono">{new Date(order.createdAt).toLocaleString('vi-VN')}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Cập nhật gần nhất:</span>
                        <strong className="text-slate-800 font-mono">{new Date(order.updatedAt).toLocaleString('vi-VN')}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Tổng số lượng:</span>
                        <strong className="text-slate-800">{order.items.reduce((s, i) => s + i.quantity, 0)} thiết bị</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Tổng tiền đơn:</span>
                        <strong className="text-primary font-extrabold">{formatVND(order.totalAmount)}</strong>
                      </div>
                    </div>

                    {order.cancelReason && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-800">
                        <AlertTriangle size={15} className="text-rose-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <strong className="block text-xs">Đơn hàng đã bị hủy / giao thất bại:</strong>
                          <p className="text-[11px] text-rose-700 mt-0.5">{order.cancelReason}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab danh sách sản phẩm */}
                {(activeDetailTab === 'ITEMS' || activeDetailTab === 'OVERVIEW') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 text-xs">
                        Chi tiết sản phẩm đã đặt
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        Giá và cấu hình cố định tại thời điểm đặt hàng
                      </span>
                    </div>

                    <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100/80 text-slate-600 text-[11px] font-semibold border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">Sản phẩm</th>
                            <th className="p-2.5">Mã sản phẩm</th>
                            <th className="p-2.5">Cấu hình</th>
                            <th className="p-2.5 text-center">Số lượng</th>
                            <th className="p-2.5 text-right">Đơn giá đặt mua</th>
                            <th className="p-2.5 text-right">Thành tiền</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {order.items.map((it, idx) => (
                            <tr key={it.orderItemId || idx} className="hover:bg-slate-50/50">
                              <td className="p-2.5">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex-shrink-0 overflow-hidden flex items-center justify-center">
                                    {it.imageUrl ? (
                                      <img
                                        src={it.imageUrl}
                                        alt={it.productNameSnapshot}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).src = '/techora-symbol.png';
                                        }}
                                      />
                                    ) : (
                                      <Package size={14} className="text-slate-400" />
                                    )}
                                  </div>
                                  <div>
                                    <strong className="text-slate-900 text-xs block">{it.productNameSnapshot}</strong>
                                    {it.imeiCodes && it.imeiCodes.length > 0 && (
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {it.imeiCodes.map((code) => (
                                          <span
                                            key={code}
                                            className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200"
                                          >
                                            IMEI: {code}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="p-2.5 font-mono text-slate-600 text-[11px]">{it.skuSnapshot}</td>
                              <td className="p-2.5 text-slate-600 text-[11px]">{it.colorSnapshot} - {it.romSnapshot}</td>
                              <td className="p-2.5 text-center font-bold text-slate-800">{it.quantity}</td>
                              <td className="p-2.5 text-right font-mono text-slate-700">{formatVND(it.unitPrice)}</td>
                              <td className="p-2.5 text-right font-mono font-bold text-slate-900">{formatVND(it.lineTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Tab người nhận & thanh toán */}
                {activeDetailTab === 'OVERVIEW' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-2.5 shadow-xs">
                      <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-xs pb-1.5 border-b border-slate-100">
                        <User size={14} className="text-primary" />
                        <span>Người nhận & Địa chỉ giao hàng</span>
                      </div>
                      
                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Họ và tên người nhận:</span>
                          <strong className="text-slate-900 text-sm">{order.recipientName}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Số điện thoại liên hệ:</span>
                          <span className="font-mono font-bold text-slate-800 text-xs">{order.recipientPhone}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Địa chỉ giao hàng thực tế:</span>
                          <p className="text-slate-700 text-xs mt-0.5 leading-relaxed bg-slate-50 p-2 rounded-xl border border-slate-200/70">
                            {order.shippingAddress}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Ghi chú của khách hàng:</span>
                          {order.note?.trim() ? (
                            <p className="text-amber-950 text-xs mt-0.5 leading-relaxed bg-amber-50/70 p-2 rounded-xl border border-amber-200/80 whitespace-pre-line">
                              {order.note.trim()}
                            </p>
                          ) : (
                            <p className="text-slate-400 italic text-xs mt-0.5">Không có ghi chú</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-2.5 shadow-xs">
                      <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-xs pb-1.5 border-b border-slate-100">
                        <CreditCard size={14} className="text-emerald-600" />
                        <span>Tổng kết thanh toán</span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-600">
                        <div className="flex justify-between">
                          <span>Tổng tiền hàng (Tạm tính):</span>
                          <strong className="text-slate-800 font-mono">{formatVND(order.subtotal)}</strong>
                        </div>
                        {order.voucherDiscount > 0 && (
                          <div className="flex justify-between text-emerald-600 font-semibold">
                            <span>Giảm giá từ mã ưu đãi:</span>
                            <span className="font-mono">-{formatVND(order.voucherDiscount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>Phí vận chuyển:</span>
                          <span className="text-slate-700 font-medium">
                            {order.shippingFee === 0? 'Miễn phí giao hàng': formatVND(order.shippingFee)}
                          </span>
                        </div>

                        <div className="border-t border-slate-200/80 pt-2 flex justify-between items-center text-sm font-extrabold text-slate-900">
                          <span>Tổng thanh toán:</span>
                          <span className="text-primary font-mono text-base">{formatVND(order.totalAmount)}</span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                          <div>
                            <span className="text-slate-400 block">Phương thức:</span>
                            <strong className="text-slate-800">
                              {order.paymentMethod === 'COD'? 'Thu hộ tiền mặt (COD)': 'Chuyển khoản QR'}
                            </strong>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-400 block">Trạng thái thanh toán:</span>
                            <span className={`inline-block px-2 py-0.5 rounded-md font-bold border ${paymentObj.badgeClass}`}>
                              {paymentObj.label}
                            </span>
                          </div>
                        </div>

                        {order.paymentDeadline && (
                          <p className="text-[10px] text-amber-600 font-medium mt-1">
                            Thời hạn giữ chỗ thanh toán: {new Date(order.paymentDeadline).toLocaleTimeString('vi-VN')}
                          </p>
                        )}

                        {canAdminConfirmPayment(order) && (
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-bold flex items-center gap-1 ${
                              order.paymentStatus === 'UNPAID' ? 'text-slate-600' : 'text-emerald-700'
                            }`}>
                              {order.paymentStatus === 'UNPAID' ? (
                                <>
                                  <Clock size={13} className="text-amber-500" /> Khách chưa bấm "Tôi đã chuyển khoản"
                                </>
                              ) : (
                                <>
                                  <Check size={13} className="text-emerald-600" /> Khách đã gửi xác nhận chuyển khoản
                                </>
                              )}
                            </span>
                            <button
                              onClick={() => handleAdminConfirmPayment(order)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition shadow-xs"
                            >
                              <Check size={12} />
                              <span>Xác nhận đã nhận tiền</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                )}

                {/* Tab lịch sử trạng thái */}
                {activeDetailTab === 'LOGS' && (
                  <div className="space-y-3">
                    <span className="font-semibold text-slate-800 text-xs block">
                      Lịch sử trạng thái đơn hàng
                    </span>

                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                        {order.statusHistory.map((h, i) => (
                          <div key={i} className="relative group">
                            <div className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-primary border-2 border-white shadow-xs" />
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]">
                              <span className="font-bold text-slate-900">{getOrderStatusLabel(h.status)}</span>
                              <span className="font-mono text-slate-400 text-[10px]">{h.time}</span>
                            </div>
                            <p className="text-slate-600 text-xs mt-0.5 bg-slate-50 p-2 rounded-xl border border-slate-100">
                              {formatHistoryNote(h.note)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab vận chuyển */}
                {activeDetailTab === 'SHIPMENT' && (
                  <div className="space-y-4">
                    <div className="p-3 bg-red-50/70 border border-red-200/80 rounded-2xl text-blue-900 text-xs flex items-start gap-2.5">
                      <Truck size={17} className="text-primary flex-shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <strong className="block text-[11px] uppercase tracking-wider text-blue-950 font-black">
                          Cơ chế đồng bộ Đơn hàng ⟷ Vận đơn
                        </strong>
                        <p className="text-[11px] leading-relaxed text-ink-deep">
                          Tiến trình: <strong>Chờ thanh toán → Chờ xác nhận → Đã xác nhận → Đang chuẩn bị hàng (Đẩy sang Bảng Vận đơn)</strong>. Sau khi đơn được chuyển sang "Đang chuẩn bị hàng", hệ thống sẽ đẩy thông tin sang Bảng Vận đơn với trạng thái ban đầu là <strong>“Đã lấy hàng”</strong>. Mọi thay đổi trạng thái vận đơn (Đã lấy hàng → Đang giao → Giao thành công / Giao thất bại) đều tự động đồng bộ sang bảng Đơn hàng.
                        </p>
                      </div>
                    </div>

                    {(order.status === 'PENDING_PAYMENT' || order.status === 'WAITING_CONFIRMATION' || order.status === 'CONFIRMED' || order.status === 'PENDING') &&!shipmentRecord? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                          <Package size={24} />
                        </div>
                        <div>
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 mb-1.5">
                            Trạng thái: Chưa đẩy sang Bảng Vận đơn
                          </span>
                          <h4 className="text-sm font-black text-slate-900">
                            {order.status === 'CONFIRMED'? 'Đơn hàng đã xác nhận — Sẵn sàng chuẩn bị hàng': 'Đơn hàng đang chờ duyệt'}
                          </h4>
                          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                            {order.status === 'CONFIRMED'? 'Nhấn nút "Bắt đầu chuẩn bị hàng & Đẩy VĐ" để bộ phận kho tiếp nhận đóng gói và hệ thống sẽ tự động khởi tạo vận đơn sang Quản lý Vận đơn.': 'Đơn hàng cần được duyệt xác nhận trước khi tiếp nhận chuẩn bị và đẩy sang Bảng Vận đơn.'}
                          </p>
                        </div>
                        {effectiveStatus === 'CONFIRMED' && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => handleTransition(order.orderId, 'PREPARING')}
                              className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-xs transition inline-flex items-center gap-1.5 text-xs"
                            >
                              <Boxes size={14} />
                              <span>Bắt đầu chuẩn bị hàng & Đẩy sang Vận đơn ngay</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ): (
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/90">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block">Đơn vị vận chuyển</span>
                            <strong className="text-slate-900 text-xs block mt-1">
                              {order.carrier || shipmentRecord?.carrier || 'Chưa chỉ định hãng VC'}
                            </strong>
                            <span className="text-[10px] text-slate-500 block mt-0.5">Tiêu chuẩn vận chuyển</span>
                          </div>

                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/90">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block">Mã vận đơn bưu cục</span>
                            <strong className="text-primary text-xs font-mono block mt-1">
                              {order.trackingCode || shipmentRecord?.trackingCode || 'Chưa cấp mã vận đơn'}
                            </strong>
                            <span className="text-[10px] text-blue-500 font-mono block mt-0.5">Mã tra cứu CSDL</span>
                          </div>

                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/90">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block">Trạng thái vận đơn</span>
                            <span className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold border mt-1 ${shipmentObj.badgeClass}`}>
                              {shipmentObj.label}
                            </span>
                            <span className="text-[10px] text-slate-500 block mt-0.5 truncate" title={shipmentObj.desc}>
                              {shipmentObj.desc}
                            </span>
                          </div>

                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/90">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block">Đồng bộ Đơn hàng</span>
                            <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border mt-1 ${
                              STATUS_PIPELINE.find(s => s.key === order.status)?.badgeClass || 'bg-slate-100 text-slate-700'
                            }`}>
                              {STATUS_PIPELINE.find(s => s.key === order.status)?.label || order.status}
                            </span>
                            <span className="text-[10px] text-emerald-600 block mt-0.5 font-semibold">
                              ✓ Khớp trạng thái CSDL
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Địa chỉ & Người nhận:</span>
                            <p className="font-bold text-slate-800">{order.recipientName} • <span className="font-mono">{order.recipientPhone}</span></p>
                            <p className="text-slate-600 text-[11px] leading-relaxed">{order.shippingAddress}</p>
                          </div>
                          <div className="space-y-1 sm:border-l sm:border-slate-200 sm:pl-3">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Thu hộ COD & Đối soát:</span>
                            <p className="font-extrabold text-slate-900 text-sm font-mono">
                              {order.paymentMethod === 'COD'? formatVND(order.totalAmount): '0₫ (Đã thanh toán Online)'}
                            </p>
                            <p className="text-slate-500 text-[10px]">
                              Hình thức: {order.paymentMethod === 'COD'? 'Shipper thu tiền mặt khi giao': 'Không thu tiền mặt'}
                            </p>
                          </div>
                        </div>

                        {(shipmentRecord?.failReason || order.cancelReason) && (
                          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs space-y-1">
                            <strong className="block text-rose-900 font-bold flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-rose-600" />
                              <span>Chi tiết nguyên nhân thất bại:</span>
                            </strong>
                            <p className="text-rose-800 leading-relaxed font-medium">
                              {shipmentRecord?.failReason || order.cancelReason}
                            </p>
                          </div>
                        )}

                        {shipmentRecord && (
                          <div className="pt-3 border-t border-slate-200">
                            <div className="p-3.5 bg-red-50/70 border border-red-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                              <div className="space-y-1">
                                <span className="font-bold text-blue-900 flex items-center gap-1.5">
                                  <Truck size={15} className="text-primary" />
                                  <span>Vận đơn do Phân hệ Quản lý Vận đơn phụ trách</span>
                                </span>
                                <p className="text-[11px] text-primary leading-relaxed">
                                  Đơn hàng đã được cấp mã vận đơn <strong className="font-mono text-blue-900">{shipmentRecord.trackingCode}</strong>. Toàn bộ thao tác cập nhật tiến trình (Đã lấy hàng, Đang vận chuyển, Hoàn tất, Lấy/Giao thất bại) được thực hiện độc quyền tại <strong>Quản lý Vận đơn</strong> và tự động đồng bộ thời gian thực sang bảng Đơn hàng.
                                </p>
                              </div>
                              <div className="flex-shrink-0">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-red-200 text-primary font-bold text-[11px] rounded-lg shadow-xs">
                                  <Sparkles size={12} className="text-primary" />
                                  <span>Đồng bộ tự động</span>
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="pt-2 text-[11px] text-slate-500 flex justify-between border-t border-slate-100">
                          <span>Cập nhật gần nhất bởi: <strong>{shipmentRecord?.updatedBy || 'Hệ thống điều phối'}</strong></span>
                          <span className="font-mono">{shipmentRecord?.updatedAt || order.updatedAt}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab đổi trả & hoàn kho */}
                {activeDetailTab === 'RETURNS' && (
                  <div className="space-y-3">
                    <span className="font-semibold text-slate-800 text-xs block">
                      Yêu cầu đổi trả & Biên bản hoàn kho
                    </span>

                    {returnRecord? (
                      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                          <div>
                            <span className="text-[10px] text-slate-400 font-mono">Mã yêu cầu: #{returnRecord.returnId}</span>
                            <h4 className="text-xs font-bold text-slate-900 mt-0.5">
                              Người yêu cầu: {returnRecord.requestedBy} ({returnRecord.phone})
                            </h4>
                          </div>
                          <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Trạng thái: {getReturnStatusLabel(returnRecord.status)}
                          </span>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                          <strong className="text-slate-800 block">Lý do yêu cầu đổi trả:</strong>
                          <p className="text-slate-600">{returnRecord.reason}</p>
                        </div>

                        {returnRecord.inspectionResult && (
                          <div className="bg-red-50 p-3 rounded-xl border border-red-200 text-xs space-y-1 text-blue-900">
                            <strong className="block">Kết quả kiểm tra ngoại quan & tem niêm phong:</strong>
                            <p>{returnRecord.inspectionResult}</p>
                            <span className="text-[10px] text-primary block font-mono">
                              Kỹ thuật viên: {returnRecord.inspectedBy || 'Chưa phân công'} • Lúc: {returnRecord.inspectedAt}
                            </span>
                          </div>
                        )}

                        {returnRecord.refundAmount && (
                          <div className="flex justify-between items-center p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs font-bold">
                            <span>Số tiền hoàn trả khách hàng:</span>
                            <span className="font-mono text-sm">{formatVND(returnRecord.refundAmount)}</span>
                          </div>
                        )}
                      </div>
                    ): order.cancelReason?.includes('RETURN')? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center gap-2 text-rose-700 font-bold text-xs pb-2 border-b border-slate-200">
                          <RotateCcw size={16} />
                          <span>Biên bản thẩm định nhập hoàn kho</span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                          {order.cancelReason}
                        </p>
                      </div>
                    ): (
                      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400">
                        <RotateCcw size={32} className="mx-auto mb-2 opacity-40 text-slate-400" />
                        <p className="font-bold text-slate-600 text-xs">Đơn hàng này chưa phát sinh khiếu nại hoặc yêu cầu đổi trả.</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Mọi hồ sơ bảo hành 1-1 và hoàn kho sẽ xuất hiện tại đây khi được khởi tạo.</p>
                      </div>
                    )}
                  </div>
                )}

              </div>

              <div className="p-3.5 sm:p-4 border-t border-slate-200/80 bg-slate-50/80 flex justify-between items-center flex-shrink-0">
                <span className="text-[11px] text-slate-500 font-mono">
                  Mã tham chiếu hệ thống: DH-REF-{order.orderId}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewDetailModal(null)}
                    className="px-4 py-2 bg-[#243247] hover:bg-[#1B2638] text-white font-bold rounded-xl text-xs transition"
                  >
                    Đóng cửa sổ
                  </button>
                </div>
              </div>
          </>
        );
      })()}
      </AccessibleModal>

      <PortalCancelOrderModal
        order={cancelModal}
        cancelReason={cancelReason}
        onCancelReasonChange={setCancelReason}
        customCancelReason={customCancelReason}
        onCustomCancelReasonChange={setCustomCancelReason}
        onClose={() => setCancelModal(null)}
        onConfirm={handleConfirmCancelOrder}
      />

      <PortalRefundModal
        order={refundModal}
        refundTxRef={refundTxRef}
        onRefundTxRefChange={setRefundTxRef}
        refundNote={refundNote}
        onRefundNoteChange={setRefundNote}
        submitting={refundSubmitting}
        onClose={() => setRefundModal(null)}
        onResolve={handleResolveRefund}
      />

      {/* Modal ký duyệt hoàn kho */}
      <AccessibleModal
        isOpen={Boolean(mb04Modal)}
        onClose={() => setMb04Modal(null)}
        labelledBy="portal-mb04-modal-title"
        backdropClassName="bg-slate-900/60 backdrop-blur-sm"
        className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4 text-xs animate-in fade-in zoom-in-95 duration-200"
      >
        {mb04Modal && (
          <>
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-rose-600">
              <RotateCcw size={18} />
              <h3 id="portal-mb04-modal-title" className="text-sm font-black text-slate-900 uppercase">
                Lập Phiếu hoàn kho — Đơn #{mb04Modal.orderCode}
              </h3>
            </div>

            <p className="text-slate-600 leading-relaxed text-[11px]">
              Kiện hàng được bưu tá hoàn về kho do phát không thành công. Thủ kho bắt buộc phải thẩm định thực tế tình trạng niêm phong (seal) trước khi ký duyệt nhập kho.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Lý do giao hàng thất bại:</label>
                <select
                  value={mb04Reason}
                  onChange={(e) => setMb04Reason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-800 font-medium text-xs focus:outline-none focus:border-primary"
                >
                  <option value="Khách hàng từ chối nhận (Đổi ý, không lấy máy)">Khách hàng từ chối nhận (Đổi ý, không lấy máy)</option>
                  {mb04Modal.cancelReason &&
                    ![
                      'Khách hàng từ chối nhận (Đổi ý, không lấy máy)',
                      'Không liên lạc được khách sau 3 lần phát',
                      'Sai thông tin địa chỉ giao nhận',
                      'Khách yêu cầu hẹn lại ngày nhưng quá hạn lưu kho',
                    ].includes(mb04Modal.cancelReason) && (
                      <option value={mb04Modal.cancelReason}>{mb04Modal.cancelReason}</option>
                    )}
                  <option value="Không liên lạc được khách sau 3 lần phát">Không liên lạc được khách sau 3 lần phát</option>
                  <option value="Sai thông tin địa chỉ giao nhận">Sai thông tin địa chỉ giao nhận</option>
                  <option value="Khách yêu cầu hẹn lại ngày nhưng quá hạn lưu kho">Khách yêu cầu hẹn lại ngày nhưng quá hạn lưu kho</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Thẩm định ngoại quan & Niêm phong (Seal):</label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition">
                    <input
                      type="radio"
                      name="seal"
                      checked={mb04SealCondition === 'INTACT'}
                      onChange={() => setMb04SealCondition('INTACT')}
                      className="accent-emerald-600 w-4 h-4"
                    />
                    <div>
                      <strong className="text-emerald-700 block text-xs">Máy nguyên seal 100% (Đủ điều kiện bán lẻ)</strong>
                      <span className="text-[10px] text-slate-400">Hệ thống sẽ tự động cộng lại vào Tồn kho khả dụng (Available Qty).</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition">
                    <input
                      type="radio"
                      name="seal"
                      checked={mb04SealCondition === 'DAMAGED'}
                      onChange={() => setMb04SealCondition('DAMAGED')}
                      className="accent-rose-600 w-4 h-4"
                    />
                    <div>
                      <strong className="text-rose-700 block text-xs">Rách seal / Móp méo hộp (Hư hại ngoại quan)</strong>
                      <span className="text-[10px] text-slate-400">Chuyển sang kho kiểm định/thanh lý theo biên bản MB04, không cộng vào tồn khả dụng bán lẻ.</span>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setMb04Modal(null)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmMb04}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-xs transition"
              >
                Ký duyệt hoàn kho
              </button>
            </div>
          </>
        )}
      </AccessibleModal>

      {/* Modal xem & in biểu mẫu đơn hàng */}
      <AccessibleModal
        isOpen={Boolean(viewFormModal)}
        onClose={() => setViewFormModal(null)}
        labelledBy="portal-order-form-modal-title"
        backdropClassName="bg-slate-900/60"
        className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-elevated space-y-4 text-xs max-h-[92vh] overflow-y-auto"
      >
        {viewFormModal && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-primary">
                <FileText size={18} />
                <h3 id="portal-order-form-modal-title" className="text-sm font-bold text-slate-900">
                  {getOrderFormTypeLabel(viewFormModal.type)} — Đơn hàng #{viewFormModal.order.orderCode}
                </h3>
              </div>
              <button 
                type="button"
                aria-label="Đóng"
                onClick={() => setViewFormModal(null)} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 bg-slate-50 border border-slate-300 rounded-xl space-y-4 text-slate-800">
              <div className="flex justify-between items-start text-[11px] pb-3 border-b border-slate-300">
                <div>
                  <div className="font-bold uppercase tracking-tight">HỆ THỐNG BÁN LẺ THIẾT BỊ CÔNG NGHỆ TECHORA</div>
                  <div className="text-slate-500">Bộ phận Điều phối & Quản trị Vận hành Bán lẻ</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-primary">{getOrderFormTypeLabel(viewFormModal.type)}</div>
                  <div className="text-slate-400 font-mono">Ngày lập: {viewFormModal.order.createdAt.split('T')[0]}</div>
                </div>
              </div>

              <div className="text-center py-2">
                <h2 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
                  {viewFormModal.type === 'ORDER' && 'ĐƠN ĐẶT HÀNG TRỰC TUYẾN'}
                  {viewFormModal.type === 'CONFIRM' && 'PHIẾU XÁC NHẬN ĐƠN HÀNG'}
                  {viewFormModal.type === 'EXPORT' && 'PHIẾU XUẤT KHO VẬT LÝ'}
                  {viewFormModal.type === 'RETURN' && 'PHIẾU NHẬP LẠI / HOÀN KHO'}
                </h2>
                <span className="font-mono text-xs text-slate-500 font-bold">#{viewFormModal.order.orderCode}</span>
              </div>

              <div className="text-[11px] bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                <div>Khách hàng: <strong>{viewFormModal.order.recipientName}</strong> • SĐT: <strong className="font-mono">{viewFormModal.order.recipientPhone}</strong></div>
                <div>Địa chỉ giao nhận: {viewFormModal.order.shippingAddress}</div>
                <div>Phương thức thanh toán: <strong>{viewFormModal.order.paymentMethod === 'COD'? 'Tiền mặt khi nhận hàng (COD)': 'Chuyển khoản QR'}</strong></div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] border border-slate-300 border-collapse bg-white">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-bold">
                      <th className="p-2 border-r border-slate-300">Mã SKU</th>
                      <th className="p-2 border-r border-slate-300">Tên sản phẩm snapshot</th>
                      <th className="p-2 border-r border-slate-300 text-center">SL</th>
                      <th className="p-2 text-right">Đơn giá</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {viewFormModal.order.items.map(it => (
                      <tr key={it.orderItemId}>
                        <td className="p-2 border-r border-slate-300 font-mono">{it.skuSnapshot}</td>
                        <td className="p-2 border-r border-slate-300 font-medium">
                          <div>{it.productNameSnapshot} ({it.colorSnapshot} - {it.romSnapshot})</div>
                          {it.imeiCodes && it.imeiCodes.length > 0 && (
                            <div className="font-mono text-[10px] text-slate-600 mt-0.5">
                              IMEI: {it.imeiCodes.join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="p-2 border-r border-slate-300 text-center font-bold">{it.quantity}</td>
                        <td className="p-2 text-right font-mono">{formatVND(it.unitPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="text-right text-[11px] space-y-0.5">
                <div>Tạm tính: <strong>{formatVND(viewFormModal.order.subtotal)}</strong></div>
                {viewFormModal.order.voucherDiscount > 0 && (
                  <div className="text-emerald-600">Voucher giảm giá: -{formatVND(viewFormModal.order.voucherDiscount)}</div>
                )}
                <div className="pt-1 border-t border-slate-200">
                  Tổng thanh toán: <strong className="text-primary font-extrabold text-xs">{formatVND(viewFormModal.order.totalAmount)}</strong>
                </div>
              </div>

              <div className="pt-4 grid grid-cols-2 text-center text-[10px] text-slate-500">
                <div>
                  <span className="font-bold block text-slate-700">Người lập phiếu</span>
                  <span className="italic mt-6 block">Nguyễn Thanh Hùng</span>
                </div>
                <div>
                  <span className="font-bold block text-slate-700">Phụ trách phê duyệt</span>
                  <span className="italic mt-6 block">Ban Giám Đốc TECHORA</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl flex items-center gap-1.5 transition"
              >
                <Printer size={13} />
                <span>In biểu mẫu</span>
              </button>
              <button
                onClick={() => setViewFormModal(null)}
                className="px-4 py-2 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-900 transition"
              >
                Đóng
              </button>
            </div>
          </>
        )}
      </AccessibleModal>

      {/* Modal chọn / quét IMEI khi đóng gói xuất kho */}
      <AccessibleModal
        isOpen={Boolean(packImeiModal)}
        onClose={() => !packImeiModal?.isSubmitting && setPackImeiModal(null)}
        labelledBy="pack-imei-modal-title"
        className="max-w-2xl w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl space-y-4 text-xs"
      >
        {packImeiModal && (() => {
          const hasMissingSelection = packImeiModal.items.some(
            (it) => (packImeiModal.selectedByVariant[it.variantId] || []).length < it.quantity
          );
          return (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 id="pack-imei-modal-title" className="font-bold text-sm text-slate-900">
                  {packImeiModal.mode === 'PREPARE'
                    ? `Chọn IMEI chuẩn bị hàng cho đơn #${packImeiModal.order.orderCode}`
                    : `Chọn IMEI xuất kho cho đơn #${packImeiModal.order.orderCode}`}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tìm kiếm theo mã IMEI, kiểm tra tên máy, giá bán và trạng thái trước khi xác nhận xuất đơn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !packImeiModal.isSubmitting && setPackImeiModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              {packImeiModal.items.map((it) => {
                const available = it.availableImeis || [];
                const selected = packImeiModal.selectedByVariant[it.variantId] || [];
                const searchTerm = (packImeiModal.searchByVariant[it.variantId] || '').trim().toLowerCase();
                const variantMeta = [it.color, it.rom].filter(Boolean).join(' • ');
                const filteredImeis = available.filter((code) => {
                  if (!searchTerm) return true;
                  return (
                    code.toLowerCase().includes(searchTerm) ||
                    it.productName.toLowerCase().includes(searchTerm) ||
                    it.sku.toLowerCase().includes(searchTerm)
                  );
                });
                const isEnough = selected.length >= it.quantity;

                return (
                  <div key={it.orderItemId} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-900 text-xs block">{it.productName}</span>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-mono">{it.sku}</span>
                          {variantMeta && <span>• {variantMeta}</span>}
                          <span>• Đơn giá: <strong className="text-slate-800 font-mono">{formatVND(it.unitPrice)}</strong></span>
                          <span>• SL cần: <strong className="text-slate-800">{it.quantity}</strong></span>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-bold shrink-0 border ${
                          isEnough
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {isEnough ? `✓ Đủ ${selected.length}/${it.quantity} IMEI` : `Cần chọn ${selected.length}/${it.quantity} IMEI`}
                      </span>
                    </div>

                    {available.length === 0 ? (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                        Kho hiện chưa có IMEI IN_STOCK cho SKU {it.sku}. Vui lòng vào Kho &rarr; Quản lý IMEI để nhập trước.
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative flex-1 min-w-[200px]">
                            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={packImeiModal.searchByVariant[it.variantId] || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPackImeiModal((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        searchByVariant: { ...prev.searchByVariant, [it.variantId]: val },
                                      }
                                    : prev
                                );
                              }}
                              placeholder={`Tìm nhanh trong ${available.length} IMEI khả dụng...`}
                              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-primary"
                            />
                          </div>
                          {selected.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPackImeiModal((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        selectedByVariant: { ...prev.selectedByVariant, [it.variantId]: [] },
                                      }
                                    : prev
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-600"
                            >
                              Bỏ chọn
                            </button>
                          )}
                        </div>

                        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                          <div className="grid grid-cols-12 gap-2 px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            <div className="col-span-4">Mã IMEI / Serial</div>
                            <div className="col-span-4">Tên máy</div>
                            <div className="col-span-2 text-right">Đơn giá</div>
                            <div className="col-span-2 text-right">Trạng thái</div>
                          </div>
                          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                            {filteredImeis.length === 0 ? (
                              <div className="p-4 text-center text-slate-400 text-[11px]">
                                Không tìm thấy IMEI khớp với "{packImeiModal.searchByVariant[it.variantId]}".
                              </div>
                            ) : (
                              filteredImeis.map((code) => {
                                const checked = selected.includes(code);
                                return (
                                  <button
                                    key={code}
                                    type="button"
                                    onClick={() => {
                                      setPackImeiModal((prev) => {
                                        if (!prev) return prev;
                                        const curr = prev.selectedByVariant[it.variantId] || [];
                                        const next = checked
                                          ? curr.filter((c) => c !== code)
                                          : curr.length < it.quantity
                                          ? [...curr, code]
                                          : [...curr.slice(1), code];
                                        return {
                                          ...prev,
                                          selectedByVariant: { ...prev.selectedByVariant, [it.variantId]: next },
                                        };
                                      });
                                    }}
                                    className={`w-full grid grid-cols-12 gap-2 items-center px-3 py-2 text-left transition ${
                                      checked
                                        ? 'bg-emerald-50/80 hover:bg-emerald-50'
                                        : 'bg-white hover:bg-slate-50'
                                    }`}
                                  >
                                    <div className="col-span-4 flex items-center gap-2 min-w-0">
                                      <span
                                        className={`w-4 h-4 rounded flex items-center justify-center border text-[10px] font-bold shrink-0 ${
                                          checked
                                            ? 'bg-emerald-600 border-emerald-600 text-white'
                                            : 'bg-white border-slate-300 text-transparent'
                                        }`}
                                      >
                                        ✓
                                      </span>
                                      <span className={`font-mono text-[11px] truncate ${checked ? 'font-bold text-emerald-900' : 'font-semibold text-slate-800'}`}>
                                        {code}
                                      </span>
                                    </div>
                                    <div className="col-span-4 min-w-0">
                                      <span className="text-[11px] text-slate-700 font-medium block truncate">
                                        {it.productName}
                                      </span>
                                      {variantMeta && (
                                        <span className="text-[10px] text-slate-400 block truncate">{variantMeta}</span>
                                      )}
                                    </div>
                                    <div className="col-span-2 text-right font-mono text-[11px] font-semibold text-slate-700">
                                      {formatVND(it.unitPrice)}
                                    </div>
                                    <div className="col-span-2 text-right">
                                      {checked ? (
                                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                          Đang chọn
                                        </span>
                                      ) : (
                                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                          Trong kho
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="text-[11px]">
                {hasMissingSelection ? (
                  <span className="text-amber-700 font-semibold">Vui lòng chọn đủ số lượng IMEI cho tất cả sản phẩm trước khi xác nhận.</span>
                ) : (
                  <span className="text-emerald-700 font-semibold">Đã chọn đủ IMEI, sẵn sàng gán vào đơn hàng.</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={packImeiModal.isSubmitting}
                  onClick={() => setPackImeiModal(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={packImeiModal.isSubmitting || hasMissingSelection}
                  onClick={async () => {
                    setPackImeiModal((p) => (p ? { ...p, isSubmitting: true } : p));
                    try {
                      const itemImeis = Object.entries(packImeiModal.selectedByVariant)
                        .filter(([, codes]) => codes.length > 0)
                        .map(([vid, codes]) => ({ variantId: Number(vid), imeiCodes: codes }));
                      const res =
                        packImeiModal.mode === 'PREPARE'
                          ? await orderService.prepareOrder(packImeiModal.order.orderId, {
                              note: 'Đã chọn IMEI & chuẩn bị đóng gói hàng',
                              itemImeis,
                            })
                          : await orderService.packExportOrder(packImeiModal.order.orderId, {
                              packageWeightGrams: 650,
                              exportNote: 'Đã quét IMEI & đóng gói xuất kho MB03',
                              itemImeis,
                            });
                      setBulkActionFeedback(`✓ ${res.message}`);
                      setPackImeiModal(null);
                      await loadAdminOrders();
                    } catch (err: any) {
                      useToastStore.getState().showToast(err?.message || 'Xác nhận IMEI thất bại.', 'error');
                      setPackImeiModal((p) => (p ? { ...p, isSubmitting: false } : p));
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-deep disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold"
                >
                  {packImeiModal.isSubmitting
                    ? 'Đang xử lý...'
                    : packImeiModal.mode === 'PREPARE'
                    ? 'Xác nhận Chuẩn bị hàng & Gán IMEI'
                    : 'Xác nhận xuất kho IMEI'}
                </button>
              </div>
            </div>
          </>
          );
        })()}
      </AccessibleModal>

    </div>
  );
};
