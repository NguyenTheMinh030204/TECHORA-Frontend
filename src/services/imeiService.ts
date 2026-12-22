import { apiClient } from './apiClient';

export interface AdminImeiItem {
  imeiId: number;
  imeiCode: string;
  variantId: number;
  sku: string;
  productId: number;
  productName: string;
  variantName?: string | null;
  status: 'IN_STOCK' | 'SOLD' | 'DEFECTIVE' | string;
  orderId?: number | null;
  orderCode?: string | null;
  orderItemId?: number | null;
  warrantyMonths: number;
  soldAt?: string | null;
  warrantyExpiresAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminImeiListResponse {
  items: AdminImeiItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  summary: {
    total: number;
    inStock: number;
    sold: number;
    defective: number;
  };
}

export interface ImportImeisResponse {
  txnId: number;
  formCode: string;
  variantId: number;
  sku: string;
  importedQty: number;
  qtyBefore: number;
  qtyAfter: number;
  imeiCodes: string[];
  createdAt: string;
}

export interface ImeiHistoryItem {
  historyId: number;
  action: string;
  orderId?: number | null;
  performedByName?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface PublicWarrantyLookup {
  imeiCode: string;
  productName: string;
  variantName?: string | null;
  sku: string;
  status: string;
  warrantyMonths: number;
  soldAt?: string | null;
  warrantyExpiresAt?: string | null;
  isWarrantyActive: boolean;
  remainingDays?: number | null;
}

export const imeiService = {
  async getAdminImeis(params: {
    page?: number;
    size?: number;
    variantId?: number;
    productId?: number;
    status?: string;
    search?: string;
  } = {}): Promise<AdminImeiListResponse> {
    const res = await apiClient.get<{ success: boolean; data: AdminImeiListResponse }>('/admin/imeis', {
      params,
    });
    return res.data.data;
  },

  async getAvailableByVariant(variantId: number, limit = 100): Promise<string[]> {
    const res = await apiClient.get<{ success: boolean; data: string[] }>(
      `/admin/imeis/variant/${variantId}/available`,
      { params: { limit } }
    );
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },

  async generatePreview(variantId: number, count: number): Promise<string[]> {
    const res = await apiClient.post<{ success: boolean; data: string[] }>('/admin/imeis/generate-preview', {
      variantId,
      count,
    });
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },

  async importImeis(payload: {
    variantId: number;
    quantity: number;
    imeiCodes?: string[];
    autoGenerate?: boolean;
    warrantyMonths?: number;
    reason?: string;
  }): Promise<ImportImeisResponse> {
    const res = await apiClient.post<{ success: boolean; message?: string; data: ImportImeisResponse }>(
      '/admin/imeis/import',
      payload
    );
    return res.data.data;
  },

  async updateStatus(imeiId: number, status: 'IN_STOCK' | 'DEFECTIVE', note?: string): Promise<AdminImeiItem> {
    const res = await apiClient.patch<{ success: boolean; data: AdminImeiItem }>(
      `/admin/imeis/${imeiId}/status`,
      { status, note }
    );
    return res.data.data;
  },

  async getHistory(imeiCode: string): Promise<ImeiHistoryItem[]> {
    const res = await apiClient.get<{ success: boolean; data: ImeiHistoryItem[] }>(
      `/admin/imeis/${encodeURIComponent(imeiCode)}/history`
    );
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },

  async lookupWarranty(imeiCode: string): Promise<PublicWarrantyLookup> {
    const res = await apiClient.get<{ success: boolean; data: PublicWarrantyLookup }>(
      `/imeis/warranty/${encodeURIComponent(imeiCode.trim())}`
    );
    return res.data.data;
  },
};
