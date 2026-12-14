import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Product } from '../../types/product';
import { ProductCard } from '../product/ProductCard';

interface NewAndBestSellerSectionProps {
  products: Product[];
  bestSellers: Product[];
}

export const NewAndBestSellerSection: React.FC<NewAndBestSellerSectionProps> = ({
  products,
  bestSellers,
}) => {
  const newestProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => Number(b.productId) - Number(a.productId))
      .slice(0, 8);
  }, [products]);

  const rankedBestSellers = useMemo(() => {
    if (bestSellers.length > 0) {
      return bestSellers.slice(0, 8);
    }
    return [...products]
      .filter((p) => (p.soldCount || 0) > 0)
      .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
      .slice(0, 8);
  }, [products, bestSellers]);

  const hasBestSellers = rankedBestSellers.length > 0;
  const [activeTab, setActiveTab] = useState<'NEW' | 'BEST'>('NEW');

  if (newestProducts.length === 0 && !hasBestSellers) return null;

  const displayedList =
    activeTab === 'BEST' && hasBestSellers ? rankedBestSellers : newestProducts;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-hairline-soft">
        <div className="flex items-center gap-2" role="tablist" aria-label="Khám phá sản phẩm">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'NEW'}
            onClick={() => setActiveTab('NEW')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'NEW'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-soft text-ink hover:bg-hairline-soft'
            }`}
          >
            Sản phẩm mới
          </button>

          {hasBestSellers && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'BEST'}
              onClick={() => setActiveTab('BEST')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'BEST'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-soft text-ink hover:bg-hairline-soft'
              }`}
            >
              Bán chạy
            </button>
          )}
        </div>

        <Link
          to="/products"
          className="text-xs sm:text-sm font-semibold text-primary hover:underline inline-flex items-center gap-0.5 shrink-0"
        >
          <span>Xem tất cả sản phẩm</span>
          <ChevronRight size={15} />
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {displayedList.map((product) => (
          <ProductCard key={product.productId} product={product} />
        ))}
      </div>
    </section>
  );
};
