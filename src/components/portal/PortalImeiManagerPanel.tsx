import React, { useCallback, useEffect, useState } from 'react';
import {
  Barcode,
  CheckCircle2,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  AdminImeiItem,
  ImeiHistoryItem,
  imeiService,
} from '../../services/imeiService';
import { useToastStore } from '../../stores/toastStore';

interface ImeiSkuOption {
  variantId: number;
  sku: string;
  productName: string;
  color?: string;
  onHandQty: number;
}

interface PortalImeiManagerPanelProps {
  skuOptions: ImeiSkuOption[];
  onInventoryMutated?: () => void;
}

const IMEI_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  IN_STOCK: { label: 'Trong kho', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  SOLD: { label: 'Đã xuất bán', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  DEFECTIVE: { label: 'Máy lỗi', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const PortalImeiManagerPanel: React.FC<PortalImeiManagerPanelProps> = ({
  skuOptions,
  onInventoryMutated,
}) => {
  const { showToast } = useToastStore();
  const [items, setItems] = useState<AdminImeiItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, inStock: 0, sold: 0, defective: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Form nhập kho IMEI
  const [showImportModal, setShowImportModal] = useState(false);
  const [importVariantId, setImportVariantId] = useState<number>(skuOptions[0]?.variantId || 0);
  const [importQty, setImportQty] = useState<number>(1);
  const [importWarrantyMonths, setImportWarrantyMonths] = useState<number>(12);
  const [importImeiText, setImportImeiText] = useState('');
  const [importReason, setImportReason] = useState('Nhập lô hàng mới kèm IMEI');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Lịch sử vòng đời IMEI
  const [historyCode, setHistoryCode] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<ImeiHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  useEffect(() => {
    if (!importVariantId && skuOptions.length > 0) {
      setImportVariantId(skuOptions[0].variantId);
    }
  }, [skuOptions, importVariantId]);

  const loadImeis = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await imeiService.getAdminImeis({
        page,
        size: 15,
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setItems(res.items || []);
      setSummary(res.summary || { total: 0, inStock: 0, sold: 0, defective: 0 });
      setTotalPages(Math.max(1, res.totalPages || 1));
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Không thể tải danh sách IMEI.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, search, showToast]);

  useEffect(() => {
    loadImeis();
  }, [loadImeis]);

  const parsedImeiList = importImeiText
    .split(/[\n,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const handleGeneratePreview = async () => {
    if (!importVariantId || importQty <= 0) return;
    setIsGenerating(true);
    try {
      const codes = await imeiService.generatePreview(importVariantId, importQty);
      setImportImeiText(codes.join('\n'));
      showToast(`Đã sinh ${codes.length} mã IMEI chuẩn Luhn.`, 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Không thể sinh mã IMEI.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importVariantId || importQty <= 0 || isImporting) return;

    setIsImporting(true);
    try {
      const useManualCodes = parsedImeiList.length > 0;
      const res = await imeiService.importImeis({
        variantId: importVariantId,
        quantity: importQty,
        ...(useManualCodes ? { imeiCodes: parsedImeiList } : { autoGenerate: true }),
        warrantyMonths: importWarrantyMonths,
        reason: importReason.trim() || undefined,
      });
      showToast(`Đã nhập kho ${res.importedQty} IMEI (tồn mới: ${res.qtyAfter}).`, 'success');
      setShowImportModal(false);
      setImportImeiText('');
      await loadImeis();
      onInventoryMutated?.();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Nhập kho IMEI thất bại.', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const handleToggleDefective = async (item: AdminImeiItem) => {
    const nextStatus = item.status === 'DEFECTIVE' ? 'IN_STOCK' : 'DEFECTIVE';
    try {
      await imeiService.updateStatus(
        item.imeiId,
        nextStatus,
        nextStatus === 'DEFECTIVE' ? 'Đánh dấu máy lỗi từ quản trị IMEI' : 'Khôi phục máy về kho bán'
      );
      showToast(`Đã cập nhật trạng thái IMEI ${item.imeiCode} -> ${nextStatus}.`, 'success');
      await loadImeis();
      onInventoryMutated?.();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Không thể cập nhật trạng thái IMEI.', 'error');
    }
  };

  const handleOpenHistory = async (imeiCode: string) => {
    setHistoryCode(imeiCode);
    setIsLoadingHistory(true);
    try {
      const list = await imeiService.getHistory(imeiCode);
      setHistoryItems(list);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Không thể tải lịch sử IMEI.', 'error');
      setHistoryItems([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Tổng IMEI quản lý</div>
          <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">{summary.total}</div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-xs">
          <div className="text-xs text-emerald-700 font-medium">Đang trong kho</div>
          <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">{summary.inStock}</div>
        </div>
        <div className="bg-white border border-sky-200 rounded-2xl p-4 shadow-xs">
          <div className="text-xs text-sky-700 font-medium">Đã xuất bán</div>
          <div className="text-xl font-bold text-sky-700 mt-1 tabular-nums">{summary.sold}</div>
        </div>
        <div className="bg-white border border-rose-200 rounded-2xl p-4 shadow-xs">
          <div className="text-xs text-rose-700 font-medium">Máy lỗi (Defective)</div>
          <div className="text-xl font-bold text-rose-600 mt-1 tabular-nums">{summary.defective}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo mã IMEI, SKU, tên sản phẩm..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-primary"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="IN_STOCK">Trong kho</option>
            <option value="SOLD">Đã xuất bán</option>
            <option value="DEFECTIVE">Máy lỗi</option>
          </select>

          <button
            type="button"
            onClick={loadImeis}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1.5"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>Làm mới</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowImportModal(true)}
          className="px-4 py-2 text-xs font-bold rounded-lg bg-primary hover:bg-primary-deep text-white flex items-center justify-center gap-1.5 shadow-xs"
        >
          <Plus size={14} />
          <span>Nhập kho IMEI</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="p-3">Mã IMEI / Serial</th>
                <th className="p-3">Sản phẩm & Biến thể</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Đơn hàng / Bảo hành</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    {isLoading ? 'Đang tải dữ liệu IMEI...' : 'Chưa có mã IMEI nào khớp bộ lọc.'}
                  </td>
                </tr>
              ) : (
                items.map((it) => {
                  const badge = IMEI_STATUS_LABELS[it.status] || {
                    label: it.status,
                    cls: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  return (
                    <tr key={it.imeiId} className="hover:bg-slate-50/70">
                      <td className="p-3 font-mono font-bold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <Barcode size={14} className="text-slate-400" />
                          <span>{it.imeiCode}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{it.productName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {it.sku} {it.variantName ? `• ${it.variantName}` : ''}
                        </div>
                      </td>
                      <td className="p-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="p-3 text-[11px] text-slate-600">
                        {it.orderId ? (
                          <div className="font-mono font-semibold text-slate-800">
                            Đơn #{it.orderCode || it.orderId}
                          </div>
                        ) : (
                          <div className="text-slate-400">Chưa xuất bán</div>
                        )}
                        {it.warrantyExpiresAt ? (
                          <div className="text-emerald-700 font-medium">
                            BH đến: {it.warrantyExpiresAt.split('T')[0]}
                          </div>
                        ) : (
                          <div className="text-slate-400">BH: {it.warrantyMonths} tháng</div>
                        )}
                      </td>
                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenHistory(it.imeiCode)}
                          className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <History size={12} />
                          <span>Vòng đời</span>
                        </button>
                        {it.status !== 'SOLD' && (
                          <button
                            type="button"
                            onClick={() => handleToggleDefective(it)}
                            className={`px-2.5 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 ${
                              it.status === 'DEFECTIVE'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                          >
                            {it.status === 'DEFECTIVE' ? <CheckCircle2 size={12} /> : <Wrench size={12} />}
                            <span>{it.status === 'DEFECTIVE' ? 'Khôi phục kho' : 'Báo lỗi'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Trang {page} / {totalPages}</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Barcode size={16} className="text-primary" />
                <span>Nhập kho kèm danh sách IMEI</span>
              </h3>
              <button type="button" onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Biến thể SKU:</label>
                <select
                  value={importVariantId}
                  onChange={(e) => setImportVariantId(Number(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg p-2 bg-white font-mono"
                >
                  {skuOptions.map((inv) => (
                    <option key={inv.variantId} value={inv.variantId}>
                      {inv.sku} - {inv.productName} ({inv.color}) [Tồn: {inv.onHandQty}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Số lượng nhập:</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={importQty}
                    onChange={(e) => setImportQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full border border-slate-300 rounded-lg p-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bảo hành (tháng):</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={importWarrantyMonths}
                    onChange={(e) => setImportWarrantyMonths(Math.max(1, parseInt(e.target.value, 10) || 12))}
                    className="w-full border border-slate-300 rounded-lg p-2 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">
                    Danh sách IMEI ({parsedImeiList.length}/{importQty}):
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePreview}
                    disabled={isGenerating || !importVariantId}
                    className="px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-semibold inline-flex items-center gap-1"
                  >
                    {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    <span>Sinh tự động {importQty} IMEI (Luhn)</span>
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={importImeiText}
                  onChange={(e) => setImportImeiText(e.target.value)}
                  placeholder="Quét barcode hoặc dán mỗi dòng 1 mã IMEI (hoặc bấm nút Sinh tự động ở trên)..."
                  className="w-full border border-slate-300 rounded-lg p-2.5 font-mono text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ghi chú nhập kho:</label>
                <input
                  type="text"
                  value={importReason}
                  onChange={(e) => setImportReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isImporting}
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-deep text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isImporting && <Loader2 size={13} className="animate-spin" />}
                  <span>{isImporting ? 'Đang nhập...' : 'Xác nhận nhập kho'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historyCode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900 font-mono">Vòng đời IMEI: {historyCode}</h3>
              <button type="button" onClick={() => setHistoryCode(null)} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {isLoadingHistory ? (
                <div className="py-6 text-center text-slate-400">Đang tải lịch sử...</div>
              ) : historyItems.length === 0 ? (
                <div className="py-6 text-center text-slate-400">Chưa có lịch sử ghi nhận.</div>
              ) : (
                historyItems.map((h) => (
                  <div key={h.historyId} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{h.action}</span>
                      <span className="text-[10px] text-slate-400">{h.createdAt.split('T')[0]}</span>
                    </div>
                    {h.note && <div className="text-slate-600">{h.note}</div>}
                    {h.performedByName && <div className="text-[10px] text-slate-500">Thực hiện: {h.performedByName}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
