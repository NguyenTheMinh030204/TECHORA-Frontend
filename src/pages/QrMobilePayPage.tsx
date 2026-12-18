import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import { paymentService, QrPaymentSessionData } from '../services/paymentService';
import { formatVND } from '../utils/orderFormatters';

export const QrMobilePayPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState<QrPaymentSessionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doneState, setDoneState] = useState<'PAID' | 'FAILED' | null>(null);

  useEffect(() => {
    let active = true;
    const initScan = async () => {
      if (!token) {
        setError('Thiếu mã xác thực QR.');
        setLoading(false);
        return;
      }
      try {
        const data = await paymentService.scanQrPayment(token);
        if (!active) return;
        setSession(data);
        if (data.paymentStatus === 'PAID') {
          setDoneState('PAID');
        } else if (data.paymentStatus === 'FAILED' || data.orderStatus === 'CANCELLED') {
          setDoneState('FAILED');
        }
      } catch (err: any) {
        if (!active) return;
        setError(err?.response?.data?.message || err?.message || 'Mã QR không hợp lệ hoặc đã hết hạn.');
      } finally {
        if (active) setLoading(false);
      }
    };
    initScan();
    return () => {
      active = false;
    };
  }, [token]);

  const handleConfirm = async () => {
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      await paymentService.confirmQrPayment(token);
      setDoneState('PAID');
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Không thể xác nhận thanh toán.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      await paymentService.cancelQrPayment(token, 'Khách hàng hủy thanh toán trên điện thoại');
      setDoneState('FAILED');
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Không thể hủy giao dịch.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
              <Smartphone size={18} />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-wide">TECHORA QR PAY</div>
              <div className="text-[11px] text-slate-400">Xác thực phiên thanh toán di động</div>
            </div>
          </div>
          <ShieldCheck size={20} className="text-emerald-400" />
        </div>

        {loading ? (
          <div className="py-10 text-center space-y-3">
            <Loader2 className="w-9 h-9 text-blue-400 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-200">Đang xác thực mã QR...</p>
          </div>
        ) : error ? (
          <div className="py-8 text-center space-y-3">
            <XCircle className="w-12 h-12 text-rose-400 mx-auto" />
            <h2 className="text-base font-bold text-white">Không thể xác thực mã QR</h2>
            <p className="text-xs text-slate-400 leading-relaxed">{error}</p>
          </div>
        ) : doneState === 'PAID' ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
            <h2 className="text-lg font-extrabold text-emerald-300">Thanh toán thành công!</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Đơn hàng <strong className="font-mono text-white">{session?.orderCode}</strong> đã được xác nhận thanh toán. Màn hình máy tính của bạn đã tự động cập nhật.
            </p>
          </div>
        ) : doneState === 'FAILED' ? (
          <div className="py-6 text-center space-y-3">
            <XCircle className="w-14 h-14 text-rose-400 mx-auto" />
            <h2 className="text-lg font-extrabold text-rose-300">Giao dịch đã bị hủy</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Đơn hàng <strong className="font-mono text-white">{session?.orderCode}</strong> đã hủy giao dịch và giải phóng tồn kho.
            </p>
          </div>
        ) : session ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-300 flex items-center gap-2.5">
              <CheckCircle2 size={18} className="flex-shrink-0 text-emerald-400" />
              <span>Đã quét mã QR thành công! Nút xác nhận trên màn hình máy tính đã được mở khóa.</span>
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Mã đơn hàng</span>
                <strong className="font-mono text-white">{session.orderCode}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Người nhận</span>
                <span className="text-slate-200 font-medium">{session.recipientName}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <span className="text-slate-400">Tổng thanh toán</span>
                <strong className="text-lg font-mono text-emerald-400">{formatVND(session.amount)}</strong>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold text-sm transition disabled:opacity-50"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận thanh toán ngay'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancel}
                className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-rose-300 font-semibold text-xs transition disabled:opacity-50"
              >
                Hủy giao dịch
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
