import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Product } from '../../types/product';
import type { CategoryItem } from '../../services/categoryService';
import { collectCategoryTreeIds, productMatchesCategoryBranch } from '../../utils/categoryUtils';
import { ProductCard } from '../product/ProductCard';
import { CategoryStripBanner } from './CategoryStripBanner';

interface AccessoriesSectionProps {
  accessories: Product[];
  accessoryCategory?: CategoryItem;
  targetUrl: string;
}

export const AccessoriesSection: React.FC<AccessoriesSectionProps> = ({
  accessories,
  accessoryCategory,
  targetUrl,
}) => {
  const [selectedSubCatId, setSelectedSubCatId] = useState<number | 'ALL'>('ALL');

  const subCategories = useMemo(() => {
    if (!accessoryCategory?.children || accessoryCategory.children.length === 0) return [];
    return accessoryCategory.children
      .filter((child) => child.isVisible !== false)
      .map((child) => {
        const ids = collectCategoryTreeIds(child);
        const count = accessories.filter((p) =>
          productMatchesCategoryBranch(p, child.categoryId, ids)
        ).length;
        return { category: child, ids, count };
      })
      .filter((item) => item.count > 0);
  }, [accessoryCategory, accessories]);

  const filteredAccessories = useMemo(() => {
    if (selectedSubCatId === 'ALL') return accessories;
    const match = subCategories.find((s) => s.category.categoryId === selectedSubCatId);
    if (!match) return accessories;
    return accessories.filter((p) =>
      productMatchesCategoryBranch(p, match.category.categoryId, match.ids)
    );
  }, [accessories, selectedSubCatId, subCategories]);

  if (accessories.length === 0) return null;

  const activeTargetUrl =
    selectedSubCatId === 'ALL'
      ? targetUrl
      : `/products?categoryId=${selectedSubCatId}`;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <CategoryStripBanner
        categoryKey={accessoryCategory?.slug || accessoryCategory?.name || 'accessory'}
        categoryLabel={accessoryCategory?.name || 'Phụ kiện & Âm thanh'}
        title={accessoryCategory?.name || 'Phụ kiện công nghệ'}
        description={accessoryCategory?.description}
        targetUrl={activeTargetUrl}
        ctaLabel="Xem phụ kiện"
        products={accessories}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-hairline-soft">
        <div className="flex items-center gap-2.5">
          <span className="w-1 h-6 bg-primary rounded-full shrink-0" aria-hidden="true" />
          <h2 className="text-lg sm:text-xl font-bold uppercase text-ink-deep tracking-tight">
            {accessoryCategory?.name || 'Phụ kiện công nghệ'}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {subCategories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedSubCatId('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                  selectedSubCatId === 'ALL'
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-canvas text-ink border-hairline-soft hover:border-primary/50'
                }`}
              >
                Tất cả
              </button>
              {subCategories.map(({ category }) => (
                <button
                  key={category.categoryId}
                  type="button"
                  onClick={() => setSelectedSubCatId(category.categoryId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                    selectedSubCatId === category.categoryId
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-canvas text-ink border-hairline-soft hover:border-primary/50'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          )}

          <Link
            to={activeTargetUrl}
            className="text-xs sm:text-sm font-semibold text-primary hover:underline inline-flex items-center gap-0.5 ml-auto md:ml-2 shrink-0"
          >
            <span>Xem tất cả</span>
            <ChevronRight size={15} />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {filteredAccessories.slice(0, 8).map((item) => (
          <ProductCard key={item.productId} product={item} compact={true} />
        ))}
      </div>
    </section>
  );
};

interface ExtraCategorySectionProps {
  title: string;
  targetUrl: string;
  products: Product[];
  category?: CategoryItem;
}

export const ExtraCategorySection: React.FC<ExtraCategorySectionProps> = ({
  title,
  targetUrl,
  products,
  category,
}) => {
  if (products.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <CategoryStripBanner
        categoryKey={category?.slug || title}
        categoryLabel={category?.name || title}
        title={title}
        description={category?.description}
        targetUrl={targetUrl}
        ctaLabel="Xem danh mục"
        products={products}
      />

      <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-hairline-soft">
        <div className="flex items-center gap-2.5">
          <span className="w-1 h-6 bg-primary rounded-full shrink-0" aria-hidden="true" />
          <h2 className="text-lg sm:text-xl font-bold uppercase text-ink-deep tracking-tight">
            {title}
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

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {products.slice(0, 4).map((p) => (
          <ProductCard key={p.productId} product={p} />
        ))}
      </div>
    </section>
  );
};
