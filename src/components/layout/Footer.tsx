import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
import { NoelFooterDecor, NoelBottomSnowBank } from '../common/NoelOverlay';
import { useNoelStore } from '../../stores/noelStore';

interface FooterLinkItem {
  label: string;
  to?: string;
  href?: string;
}

interface FooterColumnGroup {
  title: string;
  links: FooterLinkItem[];
}

const FOOTER_COLUMNS: FooterColumnGroup[] = [
  {
    title: 'Khám phá',
    links: [
      { label: 'Tất cả sản phẩm', to: '/products' },
      { label: 'So sánh cấu hình', to: '/compare' },
      { label: 'Danh sách yêu thích', to: '/wishlist' },
      { label: 'Giỏ hàng của tôi', to: '/cart' },
    ],
  },
  {
    title: 'Chính sách',
    links: [
      { label: 'Bảo hành chính hãng', to: '/chinh-sach-bao-hanh' },
      { label: 'Đổi trả 1-1 trong 7 ngày', to: '/chinh-sach-doi-tra' },
      { label: 'Giao nhận & COD / QR', to: '/chinh-sach-giao-nhan' },
      { label: 'Tra cứu đơn & vận đơn', to: '/orders' },
    ],
  },
  {
    title: 'Hỗ trợ',
    links: [
      { label: 'Câu hỏi thường gặp', to: '/faq' },
      { label: 'Tổng đài: 1800 6018', href: 'tel:18006018' },
      { label: 'Email: theminh03022004@gmail.com', href: 'mailto:theminh03022004@gmail.com' },
      { label: 'Kho Hà Nội & TP.HCM' },
    ],
  },
];

const LEGAL_LINKS: FooterLinkItem[] = [
  { label: 'Bảo mật', to: '/chinh-sach-bao-mat' },
  { label: 'Điều khoản', to: '/dieu-khoan' },
  { label: 'Hỗ trợ CSKH', to: '/faq' },
];

const PARTNER_ITEMS: FooterLinkItem[] = [
  { label: '1800 6018', href: 'tel:18006018' },
  { label: 'Giao nhanh 2H' },
  { label: 'Viettel Post' },
  { label: 'GHTK' },
];

const FOOTER_HOVER_CSS = `
.ng-footer-link {
  position: relative;
  display: inline-block;
  padding: 2px 0;
  transition: color 0.2s ease;
}
.ng-footer-squiggle {
  position: absolute;
  left: -2px;
  right: -2px;
  bottom: -3px;
  width: calc(100% + 4px);
  height: 7px;
  pointer-events: none;
  overflow: visible;
}
.ng-footer-squiggle path {
  fill: none;
  stroke: #D71920;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}
.dark .ng-footer-squiggle path {
  stroke: #EF4444;
}
.ng-footer-noel .ng-footer-squiggle path {
  stroke: #B0141B;
}
.dark .ng-footer-noel .ng-footer-squiggle path {
  stroke: #DFC07F;
}
.ng-footer-link:hover .ng-footer-squiggle path,
.ng-footer-link:focus-visible .ng-footer-squiggle path {
  stroke-dashoffset: 0;
}
@keyframes ng-footer-up {
  0%, 100% { transform: none; }
  50% { transform: translateY(-3px); }
}
.ng-footer-totop:hover {
  transform: translateY(-2px);
}
.ng-footer-totop:hover svg {
  animation: ng-footer-up 0.6s ease-in-out infinite;
}
`;

export const Footer: React.FC = () => {
  const navigate = useNavigate();
  const isNoel = useNoelStore((s) => s.isNoel);

  const handleSpaNavigate = (to: string) => {
    navigate(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const squiggle = (
    <svg
      className="ng-footer-squiggle"
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path pathLength={1} d="M1 5 C10 1 16 7 25 4 S40 1 50 4 S66 7 75 4 S90 1 99 4" />
    </svg>
  );

  const renderLink = (item: FooterLinkItem, extraClass = '') => {
    const textTone = isNoel
      ? 'text-[#374151] hover:text-[#9B1B2B] dark:text-[#F3EBE3]/85 dark:hover:text-[#F5E4B8]'
      : 'text-steel hover:text-ink-deep';
    const staticTone = isNoel
      ? 'text-[#4B5563] dark:text-[#E6DDD5]/75'
      : 'text-steel';
    const baseClass = `ng-footer-link whitespace-nowrap text-[13px] font-medium ${textTone} ${extraClass}`;
    if (item.to) {
      return (
        <a
          href={item.to}
          onClick={(e) => {
            e.preventDefault();
            handleSpaNavigate(item.to!);
          }}
          className={baseClass}
        >
          <span>{item.label}</span>
          {squiggle}
        </a>
      );
    }
    if (item.href) {
      return (
        <a href={item.href} className={baseClass}>
          <span>{item.label}</span>
          {squiggle}
        </a>
      );
    }
    return (
      <span className={`inline-block whitespace-nowrap text-[13px] font-medium ${staticTone} ${extraClass}`}>
        {item.label}
      </span>
    );
  };

  return (
    <footer
      className={`w-full mt-0 font-sans transition-colors ${
        isNoel
          ? 'ng-footer-noel relative overflow-hidden border-t-2 border-[#8E1827] dark:border-[#C5A46A]/45 bg-gradient-to-b from-[#FDF8F2] via-[#FAF1E6] to-[#F5E9DA] dark:from-[#2B0E14] dark:via-[#210B10] dark:to-[#18080B] text-ink dark:text-[#F5EFE9]'
          : 'border-t border-hairline-soft bg-canvas text-ink'
      }`}
    >
      <style>{FOOTER_HOVER_CSS}</style>
      <NoelFooterDecor />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-9 pb-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8 lg:gap-12 pb-8">
          <div className="max-w-xs shrink-0 space-y-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleSpaNavigate('/');
              }}
              className="inline-flex items-center gap-2.5 group"
            >
              <BrandLogo showSubtitle={false} compact />
            </a>
            <p className={`text-[13px] leading-relaxed font-normal ${
              isNoel ? 'text-[#4B5563] dark:text-[#E6DDD5]/80' : 'text-steel'
            }`}>
              Hệ thống bán lẻ thiết bị di động chính hãng — giữ chỗ kho thời gian thực, thanh toán COD & QR, giao nhanh 2H toàn quốc.
            </p>
          </div>

          {/* 3 cột liên kết căn đều chiều ngang */}
          <nav
            aria-label="Footer"
            className="w-full lg:flex-1 lg:max-w-2xl grid grid-cols-2 sm:grid-cols-3 gap-x-8 sm:gap-x-12 gap-y-6"
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title} className="min-w-0">
                <h3 className={`text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                  isNoel ? 'text-[#881624] dark:text-[#E5C98E] mb-1.5' : 'text-ink-deep mb-3'
                }`}>
                  {col.title}
                </h3>
                {isNoel && (
                  <span
                    aria-hidden="true"
                    className="block w-5 h-[1.5px] bg-[#C5A46A]/85 mb-3"
                  />
                )}
                <ul className="space-y-2">
                  {col.links.map((item) => (
                    <li key={item.label} className="leading-snug">
                      {renderLink(item)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className={`relative pt-5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 text-xs ${
          isNoel
            ? 'border-t border-[#8E1827]/20 dark:border-[#C5A46A]/30'
            : 'border-t border-dashed border-hairline-soft'
        }`}>
          {isNoel && (
            <svg
              viewBox="0 0 12 12"
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute -top-[6px] left-1/2 -translate-x-1/2 w-3 h-3 text-[#9B1B2B] dark:text-[#E5C98E] bg-[#F7ECDF] dark:bg-[#1E0A0E] px-0.5"
              fill="currentColor"
            >
              <path d="M6 0.5 L7.1 4.9 L11.5 6 L7.1 7.1 L6 11.5 L4.9 7.1 L0.5 6 L4.9 4.9 Z" />
            </svg>
          )}
          <p className={`whitespace-nowrap ${
            isNoel ? 'text-[#4B5563] dark:text-[#E6DDD5]/75' : 'text-steel'
          }`}>
            © 2026 TECHORA. Hệ thống bán lẻ thiết bị công nghệ chính hãng.
          </p>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-5 gap-y-2">
            <ul className="flex items-center gap-4">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>{renderLink(item, 'text-xs')}</li>
              ))}
            </ul>

            <span
              className={`hidden lg:inline-block h-3.5 w-px ${
                isNoel ? 'bg-[#8E1827]/25 dark:bg-[#C5A46A]/35' : 'bg-hairline-soft'
              }`}
              aria-hidden="true"
            />

            <ul className="flex items-center gap-4">
              {PARTNER_ITEMS.map((item) => (
                <li key={item.label}>
                  {renderLink(
                    item,
                    isNoel
                      ? 'text-xs font-semibold text-[#1F2937] dark:text-[#FFF8F0]'
                      : 'text-xs font-semibold text-ink-deep'
                  )}
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className={`ng-footer-totop inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold px-3 py-1.5 rounded-full border transition-all duration-200 cursor-pointer ${
                isNoel
                  ? 'text-[#881624] border-[#881624]/45 bg-white/70 hover:bg-[#881624] hover:text-[#FFF8F0] hover:border-[#881624] dark:text-[#FFF8F0] dark:border-[#C5A46A]/55 dark:bg-white/5 dark:hover:bg-[#C5A46A]/20 dark:hover:border-[#E5C98E] dark:hover:text-[#F5E4B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A46A]/50'
                  : 'text-ink-deep border-ink-deep/80 hover:border-primary hover:text-primary'
              }`}
            >
              <span>Lên đầu trang</span>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20 C11 14 12.5 9 12 4 M6 10 C8 8 10 6 12 4 C14 6 16 8 18.5 9.5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <NoelBottomSnowBank />
    </footer>
  );
};
