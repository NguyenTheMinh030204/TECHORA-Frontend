import React, { useEffect, useState } from 'react';
import { getCountdownParts } from '../../services/promotionService';

interface FlashSaleCountdownProps {
  endAt: string | null;
  label?: string;
}

/**
 * Component đếm ngược độc lập nhằm cô lập chu kỳ cập nhật mỗi giây,
 * tránh gây render lại toàn bộ trang chủ hoặc trang chi tiết sản phẩm.
 */
export const FlashSaleCountdown: React.FC<FlashSaleCountdownProps> = React.memo(
  ({ endAt, label = 'Kết thúc trong:' }) => {
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
      const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
      return () => window.clearInterval(timer);
    }, []);

    const countdown = getCountdownParts(endAt, nowMs);

    return (
      <div className="inline-flex items-center gap-2.5 bg-[#6E0A0F]/60 border border-white/20 px-3 py-1.5 rounded-xl">
        <span className="text-white/95 font-semibold text-[11px] sm:text-xs whitespace-nowrap tracking-tight">
          {label}
        </span>
        <div className="flex items-center gap-1 font-mono font-extrabold text-sm sm:text-base tabular-nums">
          {countdown.hasDays && (
            <>
              <span
                className="flash-sale-digit min-w-[28px] sm:min-w-[32px] h-7 sm:h-8 px-1.5 inline-flex items-center justify-center bg-white text-[#9E1118] rounded-lg shadow-xs"
                title="Ngày"
              >
                {countdown.days}
              </span>
              <span className="text-[#FFC928] font-black select-none">:</span>
            </>
          )}
          <span
            className="flash-sale-digit min-w-[28px] sm:min-w-[32px] h-7 sm:h-8 px-1.5 inline-flex items-center justify-center bg-white text-[#9E1118] rounded-lg shadow-xs"
            title="Giờ"
          >
            {countdown.hours}
          </span>
          <span className="text-[#FFC928] font-black select-none">:</span>
          <span
            className="flash-sale-digit min-w-[28px] sm:min-w-[32px] h-7 sm:h-8 px-1.5 inline-flex items-center justify-center bg-white text-[#9E1118] rounded-lg shadow-xs"
            title="Phút"
          >
            {countdown.minutes}
          </span>
          <span className="text-[#FFC928] font-black select-none">:</span>
          <span
            className="flash-sale-digit min-w-[28px] sm:min-w-[32px] h-7 sm:h-8 px-1.5 inline-flex items-center justify-center bg-white text-[#9E1118] rounded-lg shadow-xs"
            title="Giây"
          >
            {countdown.seconds}
          </span>
        </div>
      </div>
    );
  }
);

FlashSaleCountdown.displayName = 'FlashSaleCountdown';
