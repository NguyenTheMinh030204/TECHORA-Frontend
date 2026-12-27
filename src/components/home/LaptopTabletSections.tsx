import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Product } from '../../types/product';
import type { CategoryItem } from '../../services/categoryService';
import { ProductCard } from '../product/ProductCard';
import { formatVND } from '../common/PriceDisplay';
import { CategoryStripBanner } from './CategoryStripBanner';

interface LaptopSectionProps {
  laptops: Product[];
  targetUrl: string;
  category?: CategoryItem;
}

export const LaptopSection: React.FC<LaptopSectionProps> = ({ laptops, targetUrl, category }) => {
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    laptops.forEach((p) => {
      const b = p.brandName?.trim();
      if (b && b.toLowerCase() !== 'khác') {
        counts.set(b, (counts.get(b) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }, [laptops]);

  const filteredLaptops = useMemo(() => {
    if (selectedBrand === 'ALL') return laptops;
    return laptops.filter(
      (p) => p.brandName.toLowerCase() === selectedBrand.toLowerCase()
    );
  }, [laptops, selectedBrand]);

  if (laptops.length === 0) return null;

  const spotlightLaptop = filteredLaptops[0];
  const gridLaptops =
    filteredLaptops.length > 4 ? filteredLaptops.slice(1, 5) : filteredLaptops.slice(0, 4);

  const spotlightPrice = spotlightLaptop?.variants[0]?.salePrice || 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <CategoryStripBanner
        categoryKey={category?.slug || 'laptop'}
        categoryLabel={category?.name || 'Laptop & MacBook'}
        title={category?.name || 'Laptop chính hãng'}
        description={category?.description}
        targetUrl={targetUrl}
        ctaLabel="Xem laptop"
        products={laptops}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-hairline-soft">
        <div className="flex items-center gap-2.5">
          <span className="w-1 h-6 bg-primary rounded-full shrink-0" aria-hidden="true" />
          <h2 className="text-lg sm:text-xl font-bold uppercase text-ink-deep tracking-tight">
            Laptop chính hãng
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {availableBrands.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedBrand('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                  selectedBrand === 'ALL'
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-canvas text-ink border-hairline-soft hover:border-primary/50'
                }`}
              >
                Tất cả
              </button>
              {availableBrands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                    selectedBrand === brand
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-canvas text-ink border-hairline-soft hover:border-primary/50'
                  }`}
                >
                  {brand}
                </button>
              ))}
            </div>
          )}

          <Link
            to={targetUrl}
            className="text-xs sm:text-sm font-semibold text-primary hover:underline inline-flex items-center gap-0.5 ml-auto md:ml-2 shrink-0"
          >
            <span>Xem tất cả</span>
            <ChevronRight size={15} />
          </Link>
        </div>
      </div>

      {filteredLaptops.length > 4 && spotlightLaptop && (
        <div className="mb-4 rounded-xl border border-hairline-soft bg-canvas overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4 sm:gap-6 p-4 sm:p-5">
            <div className="md:col-span-7 space-y-2.5">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded bg-primary text-on-primary">
                Laptop tiêu biểu
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-ink-deep line-clamp-2">
                {spotlightLaptop.name}
              </h3>
              <p className="text-xs sm:text-sm text-steel line-clamp-2 max-w-2xl">
                {spotlightLaptop.description ||
                  'Thiết kế mỏng nhẹ, hiệu năng ổn định cho học tập, văn phòng và đồ họa.'}
              </p>
              <div className="flex items-center gap-4 pt-1 flex-wrap">
                {spotlightPrice > 0 && (
                  <span className="text-lg sm:text-xl font-bold text-ink-deep tabular-nums">
                    {formatVND(spotlightPrice)}
                  </span>
                )}
                <Link
                  to={`/product/${spotlightLaptop.productId}`}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-primary hover:bg-primary-deep text-on-primary text-xs font-bold transition-colors"
                >
                  <span>Khám phá ngay</span>
                  <ChevronRight size={14} />
                </Link>
              </div>
            </div>

            <Link
              to={`/product/${spotlightLaptop.productId}`}
              className="md:col-span-5 h-48 sm:h-52 md:h-56 rounded-xl product-image-stage flex items-center justify-center p-3 sm:p-4 overflow-hidden group"
            >
              <img
                src={spotlightLaptop.thumbnail || spotlightLaptop.variants[0]?.imageUrl || ''}
                alt={spotlightLaptop.name}
                loading="lazy"
                decoding="async"
                className="max-h-full max-w-full w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {gridLaptops.map((laptop) => (
          <ProductCard key={laptop.productId} product={laptop} />
        ))}
      </div>
    </section>
  );
};

interface TabletSectionProps {
  tablets: Product[];
  targetUrl: string;
  category?: CategoryItem;
}

export const TabletSection: React.FC<TabletSectionProps> = ({ tablets, targetUrl, category }) => {
  if (tablets.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <CategoryStripBanner
        categoryKey={category?.slug || 'tablet'}
        categoryLabel={category?.name || 'Máy tính bảng'}
        title={category?.name || 'Máy tính bảng nổi bật'}
        description={category?.description}
        targetUrl={targetUrl}
        ctaLabel="Xem tablet"
        products={tablets}
      />

      <div className="rounded-xl border border-hairline-soft bg-surface-soft/50 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-1 h-5 bg-primary rounded-full shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold uppercase text-ink-deep tracking-tight">
              Máy tính bảng nổi bật
            </h2>
          </div>

          <Link
            to={targetUrl}
            className="text-xs sm:text-sm font-semibold text-primary hover:underline inline-flex items-center gap-0.5 shrink-0"
          >
            <span>Xem tất cả</span>
            <ChevronRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 items-stretch">
          {tablets.slice(0, 4).map((tablet) => (
            <ProductCard key={tablet.productId} product={tablet} compact={true} />
          ))}
        </div>
      </div>
    </section>
  );
};
