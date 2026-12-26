import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Product } from '../../types/product';
import type { CategoryItem } from '../../services/categoryService';
import { ProductCard } from '../product/ProductCard';
import { formatVND } from '../common/PriceDisplay';
import { CategoryStripBanner } from './CategoryStripBanner';

interface FeaturedPhonesSectionProps {
  phones: Product[];
  targetUrl: string;
  category?: CategoryItem;
}

export const FeaturedPhonesSection: React.FC<FeaturedPhonesSectionProps> = ({
  phones,
  targetUrl,
  category,
}) => {
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    phones.forEach((p) => {
      const b = p.brandName?.trim();
      if (b && b.toLowerCase() !== 'khác') {
        counts.set(b, (counts.get(b) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }, [phones]);

  const filteredPhones = useMemo(() => {
    if (selectedBrand === 'ALL') return phones;
    return phones.filter(
      (p) => p.brandName.toLowerCase() === selectedBrand.toLowerCase()
    );
  }, [phones, selectedBrand]);

  if (phones.length === 0) return null;

  const useSpotlightLayout = filteredPhones.length >= 5;
  const leadPhone = useSpotlightLayout ? filteredPhones[0] : null;
  const gridPhones = useSpotlightLayout
    ? filteredPhones.slice(1, 7)
    : filteredPhones.slice(0, 4);

  const leadVariant = leadPhone?.variants[0];
  const leadSalePrice = leadVariant?.salePrice || 0;
  const leadListPrice = leadVariant?.listPrice || 0;
  const leadDiscount =
    leadListPrice > leadSalePrice && leadSalePrice > 0
      ? Math.round(((leadListPrice - leadSalePrice) / leadListPrice) * 100)
      : 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <CategoryStripBanner
        categoryKey={category?.slug || 'phone'}
        categoryLabel={category?.name || 'Điện thoại'}
        title={category?.name || 'Điện thoại nổi bật'}
        description={category?.description}
        targetUrl={targetUrl}
        ctaLabel="Xem điện thoại"
        products={phones}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-hairline-soft">
        <div className="flex items-center gap-2.5">
          <span className="w-1 h-6 bg-primary rounded-full shrink-0" aria-hidden="true" />
          <h2 className="text-lg sm:text-xl font-bold uppercase text-ink-deep tracking-tight">
            Điện thoại nổi bật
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

      {useSpotlightLayout && leadPhone ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
          <div className="lg:col-span-4 bg-canvas border border-hairline-soft rounded-xl p-4 sm:p-5 flex flex-col justify-between hover:border-primary/50 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded bg-primary text-on-primary">
                  Nổi bật nhất
                </span>
                {leadDiscount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-warning text-slate-950">
                    -{leadDiscount}%
                  </span>
                )}
              </div>

              <Link
                to={`/product/${leadPhone.productId}`}
                className="block w-full h-56 sm:h-64 rounded-lg product-image-stage flex items-center justify-center p-4 mb-4"
              >
                <img
                  src={leadPhone.thumbnail || leadVariant?.imageUrl || ''}
                  alt={leadPhone.name}
                  loading="lazy"
                  decoding="async"
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                />
              </Link>

              <Link to={`/product/${leadPhone.productId}`} className="block">
                <h3 className="text-base sm:text-lg font-bold text-ink-deep hover:text-primary line-clamp-2 transition-colors">
                  {leadPhone.name}
                </h3>
              </Link>

              {leadPhone.highlights && leadPhone.highlights.length > 0 && (
                <ul className="mt-2.5 space-y-1 text-xs text-steel">
                  {leadPhone.highlights.slice(0, 3).map((hl, i) => (
                    <li key={i} className="truncate">
                      • {hl}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-hairline-soft flex items-end justify-between gap-3">
              <div>
                <div className="text-lg sm:text-xl font-bold text-ink-deep tabular-nums">
                  {formatVND(leadSalePrice)}
                </div>
                {leadListPrice > leadSalePrice && (
                  <div className="text-xs text-steel line-through tabular-nums">
                    {formatVND(leadListPrice)}
                  </div>
                )}
              </div>

              <Link
                to={`/product/${leadPhone.productId}`}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-deep text-on-primary text-xs font-bold transition-colors shrink-0"
              >
                Xem chi tiết
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 items-stretch">
            {gridPhones.map((phone) => (
              <ProductCard key={phone.productId} product={phone} />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
          {gridPhones.map((phone) => (
            <ProductCard key={phone.productId} product={phone} />
          ))}
        </div>
      )}
    </section>
  );
};
