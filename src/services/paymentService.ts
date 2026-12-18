import { apiClient, API_BASE_URL } from './apiClient';

export interface CreatePaymentIntentPayload {
  orderId: number;
  paymentMethod: 'BANK_TRANSFER' | 'COD' | string;
  note?: string;
}

export interface PaymentIntentData {
  paymentId: number;
  orderId: number;
  orderCode: string;
  paymentMethod: 'BANK_TRANSFER' | 'COD' | string;
  amount: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'CANCELLED';
  transactionRef: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  bankBranch?: string;
  transferContent?: string;
  qrContent?: string;
  message?: string;
  expiresAt?: string;
  paymentDeadline?: string;
  remainingSeconds?: number;
  serverTime?: string;
  demoEnabled?: boolean;
  createdAt: string;
  qrToken?: string;
  qrScanned?: boolean;
  qrScannedAt?: string;
}

export interface QrPaymentSessionData {
  paymentId: number;
  orderId: number;
  orderCode: string;
  recipientName: string;
  amount: number;
  paymentStatus: string;
  orderStatus: string;
  qrScanned: boolean;
  qrScannedAt?: string;
  expiresAt?: string;
  message: string;
}

export interface QrPaymentRealtimeEvent {
  eventId: string;
  eventType: 'QR_SCANNED' | 'PAID' | 'FAILED' | string;
  orderId: number;
  orderCode: string;
  paymentId: number;
  paymentStatus: string;
  orderStatus: string;
  qrScanned: boolean;
  qrScannedAt?: string;
  message: string;
  timestamp: string;
}

export interface SimulateCallbackData {
  paymentId: number;
  transactionRef: string;
  status: 'SUCCESS' | 'FAILED';
  orderId: number;
  orderCode: string;
  orderPaymentStatus: 'PAID' | 'UNPAID';
  paidAt?: string;
  message: string;
}

export interface AdminPaymentItem {
  paymentId: number;
  orderId: number;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: 'BANK_TRANSFER' | 'COD' | string;
  amount: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'CANCELLED';
  transactionRef: string;
  paidAt?: string;
  createdAt: string;
}

export interface AdminPaymentsResponse {
  items: AdminPaymentItem[];
  pageInfo: {
    page: number;
    size: number;
    totalPages: number;
    totalElements: number;
    hasNext: boolean;
  };
}

export interface PaymentSummaryResponse {
  fromDate?: string;
  toDate?: string;
  totalTransactions: number;
  successTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  refundedTransactions: number;
  totalCollected: number;
  totalPending: number;
  totalRefunded: number;
  totalRefundPending?: number;
  collectedByMethod: {
    BANK_TRANSFER?: number;
    COD?: number;
    [key: string]: number | undefined;
  };
}

export const getLedgerStatusBadge = (status: AdminPaymentItem['status'] | string) => {
  switch (status) {
    case 'SUCCESS':
      return { label: 'Thành công', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'PENDING':
      return { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'UNPAID':
      return { label: 'Chờ thu COD', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'CUSTOMER_CONFIRMED':
    case 'CUSTOMER_NOTIFIED':
      return { label: 'Khách báo đã CK', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'REFUND_PENDING':
      return { label: 'Chờ hoàn tiền', cls: 'bg-orange-50 text-orange-700 border-orange-200' };
    case 'PARTIALLY_REFUNDED':
      return { label: 'Hoàn tiền một phần', cls: 'bg-purple-50 text-purple-700 border-purple-200' };
    case 'EXPIRED':
      return { label: 'Hết hạn', cls: 'bg-slate-100 text-slate-600 border-slate-300' };
    case 'FAILED':
      return { label: 'Thất bại', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'REFUNDED':
      return { label: 'Đã hoàn tiền', cls: 'bg-purple-50 text-purple-700 border-purple-200' };
    case 'CANCELLED':
    default:
      return { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
};

export const paymentService = {
  /**
   * API 10.1: POST /api/v1/payments/create-intent
   * Tạo yêu cầu thanh toán (Client - Auth)
   */
  async createPaymentIntent(payload: CreatePaymentIntentPayload): Promise<PaymentIntentData> {
    try {
      const res = await apiClient.post<{
        success: boolean;
        data: PaymentIntentData;
      }>('/payments/create-intent', payload);

      if (res.data?.data) {
        return res.data.data;
      }
      throw new Error('Không nhận được thông tin thanh toán từ máy chủ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể khởi tạo phiên thanh toán. Vui lòng thử lại sau.'
      );
    }
  },

  /**
   * API POST /api/v1/payments/{paymentId}/simulate-success
   * Mô phỏng khách hàng thanh toán chuyển khoản thành công
   */
  async simulateSuccess(paymentId: number): Promise<SimulateCallbackData> {
    const res = await apiClient.post<{
      success: boolean;
      data: SimulateCallbackData;
    }>(`/payments/${paymentId}/simulate-success`);
    if (res.data?.data) {
      return res.data.data;
    }
    throw new Error('Không nhận được phản hồi từ máy chủ thanh toán');
  },

  /**
   * API POST /api/v1/payments/{paymentId}/simulate-failure
   * Mô phỏng khách hàng thanh toán chuyển khoản thất bại / hủy
   */
  async simulateFailure(paymentId: number, reason?: string): Promise<SimulateCallbackData> {
    const res = await apiClient.post<{
      success: boolean;
      data: SimulateCallbackData;
    }>(`/payments/${paymentId}/simulate-failure`, null, {
      params: { reason: reason || 'Khách hàng hủy thanh toán' }
    });
    if (res.data?.data) {
      return res.data.data;
    }
    throw new Error('Không nhận được phản hồi từ máy chủ thanh toán');
  },

  async scanQrPayment(token: string): Promise<QrPaymentSessionData> {
    const res = await apiClient.get<{ success: boolean; data: QrPaymentSessionData }>(
      `/payments/qr/${encodeURIComponent(token)}`
    );
    if (res.data?.data) {
      return res.data.data;
    }
    throw new Error('Không thể xác thực mã QR thanh toán.');
  },

  async confirmQrPayment(token: string): Promise<SimulateCallbackData> {
    const res = await apiClient.post<{ success: boolean; data: SimulateCallbackData }>(
      `/payments/qr/${encodeURIComponent(token)}/confirm`
    );
    if (res.data?.data) {
      return res.data.data;
    }
    throw new Error('Không thể xác nhận thanh toán QR.');
  },

  async cancelQrPayment(token: string, reason?: string): Promise<SimulateCallbackData> {
    const res = await apiClient.post<{ success: boolean; data: SimulateCallbackData }>(
      `/payments/qr/${encodeURIComponent(token)}/cancel`,
      null,
      { params: reason ? { reason } : undefined }
    );
    if (res.data?.data) {
      return res.data.data;
    }
    throw new Error('Không thể hủy giao dịch thanh toán QR.');
  },

  subscribeOrderPaymentEvents(
    orderCode: string,
    onUpdate: (evt: QrPaymentRealtimeEvent) => void
  ): () => void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return () => {};
    }
    const token = localStorage.getItem('access_token');
    if (!token || !orderCode) {
      return () => {};
    }

    const url = `${API_BASE_URL}/payments/orders/${encodeURIComponent(orderCode)}/events?access_token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);

    const handlePaymentUpdate = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(event.data) as QrPaymentRealtimeEvent;
        onUpdate(parsed);
      } catch {
        // Ignore malformed SSE frames.
      }
    };

    source.addEventListener('payment-update', handlePaymentUpdate as EventListener);
    return () => {
      source.removeEventListener('payment-update', handlePaymentUpdate as EventListener);
      source.close();
    };
  },

  /**
   * API 10.3: GET /api/v1/admin/payments
   * Sổ cái thu chi & đối soát giao dịch (Portal - STAFF / ADMIN)
   */
  async getAdminPayments(params?: {
    page?: number;
    size?: number;
    status?: string;
    method?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<AdminPaymentsResponse> {
    const page = params?.page || 1;
    const size = params?.size || 10;

    try {
      const res = await apiClient.get<{
        success: boolean;
        data: AdminPaymentsResponse;
      }>('/admin/payments', {
        params: {
          page,
          size,
          status: params?.status && params.status !== 'ALL' ? params.status : undefined,
          method: params?.method && params.method !== 'ALL' ? params.method : undefined,
          search: params?.search || undefined,
          fromDate: params?.fromDate || undefined,
          toDate: params?.toDate || undefined,
        },
      });

      if (res.data?.data?.items) {
        return res.data.data;
      }
      throw new Error('Dữ liệu danh sách giao dịch thanh toán từ máy chủ không hợp lệ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể tải danh sách giao dịch thanh toán từ máy chủ.'
      );
    }
  },

  /**
   * API 10.4: GET /api/v1/admin/payments/summary
   * Báo cáo tổng hợp đối soát tài chính (Portal - STAFF / ADMIN)
   */
  async getPaymentSummary(params?: { fromDate?: string; toDate?: string }): Promise<PaymentSummaryResponse> {
    try {
      const res = await apiClient.get<{
        success: boolean;
        data: PaymentSummaryResponse;
      }>('/admin/payments/summary', {
        params: {
          fromDate: params?.fromDate || undefined,
          toDate: params?.toDate || undefined,
        },
      });

      if (res.data?.data) {
        return res.data.data;
      }
      throw new Error('Dữ liệu báo cáo tổng hợp thanh toán từ máy chủ không hợp lệ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể tải báo cáo tổng hợp thanh toán từ máy chủ.'
      );
    }
  },
};
