import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, PhoneCall } from 'lucide-react';
import { useNoelStore } from '../../stores/noelStore';

interface TopBannerItem {
  src: string;
  alt: string;
  to: string;
}

const NOEL_BANNER: TopBannerItem = {
  src: '/images/banners/top-banner-noel.webp',
  alt: 'Deal Noel Cực Đã - Giảm đến 60% - Săn deal ngay',
  to: '/products?sale=true',
};

const TET_BANNER: TopBannerItem = {
  src: '/images/banners/top-banner-tet.webp',
  alt: 'Ưu đãi sắm Tết sớm - Giảm thêm đến 10%',
  to: '/products?sale=true',
};

export const TopNotificationBar: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  const baseBanners = isNoel ? [NOEL_BANNER, TET_BANNER] : [TET_BANNER, NOEL_BANNER];
  // Nhân đôi 2 lần để vòng lặp -50% luôn phủ kín mọi độ rộng màn hình mà không bị khoảng trống
  const halfLoop = [...baseBanners, ...baseBanners];
  const loopBanners = [...halfLoop, ...halfLoop];

  return (
    <div className="bg-[#FEF6E8] text-[#334155] text-xs font-medium select-none border-b border-amber-200/60 dark:border-neutral-800 overflow-hidden w-full transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">

        {/* Dải banner hình ảnh chạy liên tục */}
        <div className="flex-1 overflow-hidden relative">
          <div className="animate-marquee-smooth flex items-center gap-0 py-0.5">
            {loopBanners.map((banner, index) => (
              <Link
                key={index}
                to={banner.to}
                className="shrink-0 block focus:outline-none hover:opacity-95 transition-opacity"
                aria-label={banner.alt}
              >
                <img
                  src={banner.src}
                  alt={banner.alt}
                  className="h-8 sm:h-9 w-auto object-contain block"
                  loading="eager"
                  decoding="async"
                />
              </Link>
            ))}
          </div>
        </div>

        {/* Liên kết tổng đài & Hỏi đáp */}
        <div className="flex items-center gap-2 sm:gap-3.5 text-[11px] sm:text-xs shrink-0 pl-2 z-20 bg-[#FEF6E8]">
          <a
            href="tel:18006936"
            className="hidden md:flex items-center gap-1 text-[#334155] hover:text-[#0F172A] transition-colors"
          >
            <PhoneCall size={12} className="text-[#059669]" />
            <span>Tổng đài: <strong className="text-[#0F172A]">1800 6936</strong></span>
          </a>
          <span className="hidden md:inline text-[#CBD5E1]">|</span>
          <Link
            to="/faq"
            className="flex items-center gap-1 text-[#1E293B] hover:text-[#0F172A] font-semibold hover:underline transition-colors"
          >
            <HelpCircle size={13} className="text-[#D97706]" />
            <span className="hidden sm:inline">Hỏi đáp & Hỗ trợ</span>
            <span className="sm:hidden">Hỗ trợ</span>
          </Link>
        </div>

      </div>
    </div>
  );
};
