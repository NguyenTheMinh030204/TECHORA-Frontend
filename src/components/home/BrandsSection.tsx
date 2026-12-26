import React from 'react';
import { Check } from 'lucide-react';
import { Brand } from '../../types/product';
import { resolveBrandLogo } from '../../utils/brandUtils';

interface BrandsSectionProps {
  brands: Brand[];
  selectedBrands: string[];
  onToggleBrand: (brandName: string) => void;
  onClearBrands: () => void;
}

const FEATURED_BRAND_LIMIT = 14;

export const BrandsSection: React.FC<BrandsSectionProps> = ({
  brands,
  selectedBrands,
  onToggleBrand,
  onClearBrands,
}) => {
  // Giới hạn 14 thương hiệu nổi bật (ưu tiên theo brandId để giữ các hãng điện thoại/laptop chủ lực) tạo đúng 2 hàng x 7 cột trên desktop
  const visibleBrands = brands
    .filter((b) => b.isVisible !== false && b.name?.trim())
    .sort((a, b) => (a.brandId || Number.MAX_SAFE_INTEGER) - (b.brandId || Number.MAX_SAFE_INTEGER))
    .slice(0, FEATURED_BRAND_LIMIT);
  if (visibleBrands.length === 0) return null;

  const isFiltered = selectedBrands.length > 0;
  const selectedSet = new Set(selectedBrands.map((b) => b.toLowerCase()));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="w-1 h-6 bg-primary rounded-full shrink-0" aria-hidden="true" />
          <h2 className="text-lg sm:text-xl font-bold uppercase text-ink-deep tracking-tight">
            Thương hiệu nổi bật
          </h2>
        </div>

        {isFiltered && (
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
              Đang lọc: {selectedBrands.join(', ')}
            </span>
            <button
              type="button"
              onClick={onClearBrands}
              className="text-xs sm:text-sm font-semibold text-primary hover:underline cursor-pointer"
            >
              Tất cả thương hiệu
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2.5 sm:gap-3">
        {visibleBrands.map((brand) => {
          const logoSrc = resolveBrandLogo(brand.logoUrl, brand.name);
          const isActive = selectedSet.has(brand.name.toLowerCase());
          return (
            <button
              key={brand.brandId}
              type="button"
              onClick={() => onToggleBrand(brand.name)}
              aria-pressed={isActive}
              className={`relative h-16 sm:h-20 rounded-xl bg-white px-3 py-2 flex items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden ${
                isActive
                  ? 'border-2 border-primary ring-4 ring-primary/20 shadow-summary -translate-y-0.5'
                  : `brand-logo-plate border hover:border-primary/60 ${
                      isFiltered ? 'opacity-60 hover:opacity-100' : ''
                    }`
              }`}
              title={isActive ? `Bỏ chọn ${brand.name}` : `Chọn thêm ${brand.name}`}
            >
              {isActive && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center shadow-xs"
                  >
                    <Check size={10} strokeWidth={3} />
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-1 bg-primary"
                  />
                </>
              )}
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={brand.name}
                  loading="lazy"
                  decoding="async"
                  className="max-h-9 sm:max-h-10 max-w-full object-contain"
                  onError={(e) => {
                    const img = e.currentTarget;
                    img.style.display = 'none';
                    const fallback = img.nextElementSibling as HTMLElement | null;
                    if (fallback) fallback.style.display = 'inline';
                  }}
                />
              ) : null}
              <span
                className={`text-xs sm:text-sm font-bold text-[#111827] truncate ${
                  logoSrc ? 'hidden' : 'inline'
                }`}
              >
                {brand.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
