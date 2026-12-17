import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { Product } from '../../types/product';
import { ProductCard } from '../product/ProductCard';
import { FlashSaleCountdown } from '../common/FlashSaleCountdown';

interface FlashSaleSectionProps {
  products: Product[];
  endAt: string | null;
  prefersReducedMotion: boolean;
}

export const FlashSaleSection: React.FC<FlashSaleSectionProps> = ({
  products,
  endAt,
  prefersReducedMotion,
}) => {
  const sliderRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const el = sliderRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setIsInView(entries[0].isIntersecting),
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [products.length]);

  const scrollNext = () => {
    const container = sliderRef.current;
    if (!container) return;
    const firstCard = container.firstElementChild as HTMLElement | null;
    const step = (firstCard?.offsetWidth || 245) + 16;
    const maxScroll = container.scrollWidth - container.clientWidth;
    if (container.scrollLeft >= maxScroll - 10) {
      container.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      container.scrollBy({ left: step, behavior: 'smooth' });
    }
  };

  const scrollPrev = () => {
    const container = sliderRef.current;
    if (!container) return;
    const firstCard = container.firstElementChild as HTMLElement | null;
    const step = (firstCard?.offsetWidth || 245) + 16;
    if (container.scrollLeft <= 10) {
      container.scrollTo({ left: container.scrollWidth, behavior: 'smooth' });
    } else {
      container.scrollBy({ left: -step, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!isInView || isPaused || isFocused || prefersReducedMotion || products.length <= 1) {
      return;
    }
    const kickTimer = window.setTimeout(scrollNext, 400);
    const timer = window.setInterval(scrollNext, 2200);
    return () => {
      window.clearTimeout(kickTimer);
      window.clearInterval(timer);
    };
  }, [isInView, isPaused, isFocused, prefersReducedMotion, products.length]);

  if (products.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flash-sale-section rounded-2xl p-4 sm:p-6 lg:p-7 text-white relative overflow-hidden bg-gradient-to-br from-[#9E1118] via-[#B4161E] to-[#8A0D13] border border-[#780B10]/60 shadow-[0_12px_32px_-12px_rgba(138,13,19,0.48)]">
        <div className="flash-sale-tech-pattern absolute inset-0 pointer-events-none" aria-hidden="true" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 pb-4 border-b border-white/20">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0">
              <Zap size={22} className="fill-[#FFC928] text-[#FFC928]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">
                  FLASH SALE
                </h2>
                <span className="text-[11px] bg-[#FFC928] text-[#171717] font-extrabold px-2.5 py-0.5 rounded-md tracking-tight whitespace-nowrap">
                  Giờ vàng hôm nay
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-white/90 mt-0.5">
                Số lượng giới hạn, khóa giữ chỗ kho khả dụng 30 phút ngay khi đặt mua
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-start lg:self-auto">
            <FlashSaleCountdown endAt={endAt} />
            <Link
              to="/products?sale=true"
              className="flash-sale-view-all inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFC928] text-[#9E1118] hover:text-[#171717] border border-white/90 shadow-sm text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              <span>Xem tất cả</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>

        <div
          className="relative z-10 group/slider"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsFocused(false);
            }
          }}
        >
          <button
            type="button"
            onClick={scrollPrev}
            aria-label="Trượt sang trái"
            className="flash-sale-nav-btn absolute -left-2 sm:-left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white text-[#171717] hover:text-[#9E1118] border border-[#F3C6C8] shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft size={18} />
          </button>

          <div
            ref={sliderRef}
            className="flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-proximity py-2 px-1"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {products.map((product) => (
              <div
                key={product.productId}
                className="w-[210px] sm:w-[224px] md:w-[236px] flex-shrink-0 snap-start flex flex-col h-auto self-stretch"
              >
                <ProductCard product={product} compact={true} flashSaleTheme={true} />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={scrollNext}
            aria-label="Trượt sang phải"
            className="flash-sale-nav-btn absolute -right-2 sm:-right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white text-[#171717] hover:text-[#9E1118] border border-[#F3C6C8] shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </section>
  );
};
