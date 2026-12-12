import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Gift,
  ShieldCheck,
  Sparkles,
  Zap,
  Smartphone,
  Laptop,
  Tablet,
  Headphones,
  Watch,
  Package,
} from 'lucide-react';
import type { Product } from '../../types/product';
import type { CategoryItem } from '../../services/categoryService';
import { ProductCard } from '../product/ProductCard';
import { formatVND } from '../common/PriceDisplay';
import { RatingStars } from '../common/RatingStars';

export type CategoryLayoutVariant = 'spotlight' | 'standard' | 'accessory' | 'wearable';

export interface HomeCategorySectionData {
  id: string;
  categoryId: number;
  name: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  targetUrl: string;
  ctaText: string;
  layout: CategoryLayoutVariant;
  subcategories: CategoryItem[];
  allItems: Product[];
}

interface HomeCategorySectionProps {
  section: HomeCategorySectionData;
  index: number;
}

function resolveFallbackIcon(categoryName?: string): React.ElementType {
  const lower = (categoryName || '').toLowerCase();
  if (lower.includes('điện thoại') || lower.includes('phone')) return Smartphone;
  if (lower.includes('laptop') || lower.includes('macbook')) return Laptop;
  if (lower.includes('máy tính bảng') || lower.includes('tablet')) return Tablet;
  if (lower.includes('đồng hồ') || lower.includes('watch')) return Watch;
  if (lower.includes('phụ kiện') || lower.includes('âm thanh') || lower.includes('tai nghe')) return Headphones;
  return Package;
}

/**
 * Large featured product card used as the focal point in spotlight categories (Phones / Laptops).
 */
const FeaturedSpotlightCard: React.FC<{ product: Product; categoryName: string }> = ({
  product,
  categoryName,
}) => {
  const defaultVariant = product.variants[0];
  const primaryImage = product.thumbnail || defaultVariant?.imageUrl || '';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [primaryImage]);

  const { salePrice, listPrice, discountPercent, specs } = useMemo(() => {
    const prices = product.variants
      .map((v) => (v.salePrice > 0 ? v.salePrice : v.listPrice || 0))
      .filter((p) => p > 0);
    const min = prices.length > 0 ? Math.min(...prices) : defaultVariant?.salePrice || 0;
    const list = defaultVariant?.listPrice || 0;
    const disc = list > min && list > 0 ? Math.round(((list - min) / list) * 100) : 0;

    const rams = Array.from(
      new Set(product.variants.map((v) => v.ramGb).filter((r): r is number => typeof r === 'number' && r > 0))
    ).sort((a, b) => a - b);
    const roms = Array.from(
      new Set(product.variants.map((v) => v.romGb).filter((r): r is number => typeof r === 'number' && r > 0))
    ).sort((a, b) => a - b);

    const screen =
      product.specGroups?.find((g) => g.groupName.toLowerCase().includes('màn'))?.items[0]?.value || '';
    const chip =
      product.specGroups
        ?.find(
          (g) =>
            g.groupName.toLowerCase().includes('cpu') ||
            g.groupName.toLowerCase().includes('cấu hình') ||
            g.groupName.toLowerCase().includes('vi xử lý')
        )
        ?.items.find((i) => i.name.toLowerCase().includes('chip') || i.name.toLowerCase().includes('vi xử lý'))
        ?.value || '';

    const tags: string[] = [];
    if (rams.length > 0) tags.push(`${rams[0]}GB RAM`);
    if (roms.length > 0) tags.push(roms.map((r) => (r >= 1024 ? '1TB' : `${r}GB`)).join(' / '));
    if (screen) tags.push(screen.split('-')[0].trim());
    if (chip) tags.push(chip);

    return {
      salePrice: min,
      listPrice: list,
      discountPercent: disc,
      specs: tags.slice(0, 4),
    };
  }, [product, defaultVariant]);

  const FallbackIcon = resolveFallbackIcon(product.categoryName || categoryName);

  return (
    <div className="group bg-canvas border border-hairline-soft hover:border-primary/45 rounded-2xl p-5 sm:p-6 flex flex-col justify-between h-full shadow-xs hover:shadow-summary transition-all duration-200">
      <div>
        {/* Top Row Badges */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#171717] text-white dark:bg-white dark:text-[#171717]">
              <Sparkles size={11} className="text-[#FFC928]" />
              <span>Nổi bật nhất</span>
            </span>
            {product.isFlashSale && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-[#FFC928] text-[#171717]">
                <Zap size={10} className="fill-[#171717] text-[#171717]" />
                <span>Flash Sale</span>
              </span>
            )}
            {product.isInstallment0 && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-soft text-ink border border-hairline-soft">
                Trả góp 0%
              </span>
            )}
          </div>
          {product.brandName && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-steel">
              {product.brandName}
            </span>
          )}
        </div>

        {/* Large Product Image Stage */}
        <Link
          to={`/product/${product.productId}`}
          viewTransition
          className="block relative overflow-hidden rounded-xl product-image-stage h-56 sm:h-64 lg:h-72 flex items-center justify-center p-4 mb-4"
        >
          {!primaryImage || imgFailed ? (
            <div className="flex flex-col items-center justify-center gap-2 text-steel/70 select-none">
              <FallbackIcon size={54} strokeWidth={1.4} className="text-steel/60" />
              <span className="text-xs font-medium">{product.categoryName || categoryName}</span>
            </div>
          ) : (
            <img
              src={primaryImage}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="max-h-full max-w-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
              onError={() => setImgFailed(true)}
            />
          )}
        </Link>

        {/* Product Title */}
        <Link to={`/product/${product.productId}`} className="block">
          <h3 className="text-base sm:text-lg font-bold text-ink-deep group-hover:text-primary transition-colors line-clamp-2 leading-snug">
            {product.name}
          </h3>
        </Link>

        {/* Spec Tags */}
        {specs.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {specs.map((spec) => (
              <span
                key={spec}
                className="text-[11px] font-medium text-charcoal bg-surface-soft border border-hairline-soft px-2.5 py-0.5 rounded-md"
              >
                {spec}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Pricing, Perks & CTA */}
      <div className="pt-4 mt-4 border-t border-hairline-soft/70 space-y-3">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <span className="text-xl sm:text-2xl font-extrabold text-primary tabular-nums">
            {formatVND(salePrice)}
          </span>
          {listPrice > salePrice && (
            <>
              <span className="text-xs sm:text-sm text-steel line-through tabular-nums">
                {formatVND(listPrice)}
              </span>
              {discountPercent > 0 && (
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#FFC928] text-[#171717]">
                  -{discountPercent}%
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-steel">
          <div className="flex items-center gap-1.5 min-w-0">
            {product.giftDescription ? (
              <>
                <Gift size={13} className="text-primary flex-shrink-0" />
                <span className="truncate text-ink">{product.giftDescription}</span>
              </>
            ) : (
              <>
                <ShieldCheck size={13} className="text-primary flex-shrink-0" />
                <span className="truncate">Chính hãng 100% • Bảo hành điện tử</span>
              </>
            )}
          </div>
          {((product.rating ?? 0) > 0 || (product.reviewCount ?? 0) > 0) && (
            <RatingStars rating={product.rating} reviewCount={product.reviewCount} size={12} compact />
          )}
        </div>

        <Link
          to={`/product/${product.productId}`}
          viewTransition
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-deep text-on-primary text-xs sm:text-sm font-bold transition-colors"
        >
          <span>Xem chi tiết &amp; Đặt mua</span>
          <ChevronRight size={15} />
        </Link>
      </div>
    </div>
  );
};

export const HomeCategorySection: React.FC<HomeCategorySectionProps> = ({ section, index }) => {
  const [activeFilter, setActiveFilter] = useState<string>('ALL');
  const Icon = section.icon;

  // Reset local section filter if global brand filter changes the available products
  useEffect(() => {
    setActiveFilter('ALL');
  }, [section.allItems.length]);

  // Extract distinct brands present in this category for quick tabs (used in spotlight & standard)
  const brandFilters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of section.allItems) {
      const b = (item.brandName || '').trim();
      if (!b) continue;
      counts.set(b, (counts.get(b) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);
  }, [section.allItems]);

  // Subcategories that actually have matching products (for accessory chip filtering)
  const activeSubcategories = useMemo(() => {
    if (!section.subcategories.length) return [];
    return section.subcategories.filter((sub) =>
      section.allItems.some((p) => Number(p.categoryId) === Number(sub.categoryId))
    );
  }, [section.subcategories, section.allItems]);

  // Filtered items based on layout type
  const filteredItems = useMemo(() => {
    if (activeFilter === 'ALL') return section.allItems;
    if (section.layout === 'accessory') {
      const targetSubId = Number(activeFilter);
      return section.allItems.filter((p) => Number(p.categoryId) === targetSubId);
    }
    return section.allItems.filter(
      (p) => (p.brandName || '').toLowerCase() === activeFilter.toLowerCase()
    );
  }, [section.allItems, section.layout, activeFilter]);

  // Alternate subtle surface band on odd-indexed sections for scrolling rhythm
  const isTintedBand = section.layout === 'standard' || (section.layout === 'spotlight' && index % 2 === 1);

  // =========================================================================
  // LAYOUT D: WEARABLE (Đồng hồ thông minh & Thiết bị đeo — thoáng, cân đối)
  // =========================================================================
  if (section.layout === 'wearable') {
    const displayItems = filteredItems.slice(0, 3);
    const gridColsClass =
      displayItems.length === 1
        ? 'grid-cols-1 max-w-sm'
        : displayItems.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-surface-soft/75 border border-hairline-soft p-5 sm:p-7 lg:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Editorial Intro Column */}
            <div className="lg:col-span-4 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-canvas border border-hairline-soft text-xs font-bold text-primary">
                <Icon size={14} />
                <span>Thiết bị đeo thông minh</span>
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-ink-deep tracking-tight leading-tight">
                  {section.title}
                </h2>
                <p className="text-xs sm:text-sm text-steel mt-2 leading-relaxed">
                  {section.subtitle}
                </p>
              </div>

              {section.subcategories.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {section.subcategories.slice(0, 4).map((sub) => (
                    <Link
                      key={sub.categoryId}
                      to={`/products?categoryId=${sub.categoryId}`}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-canvas hover:bg-primary hover:text-on-primary text-charcoal border border-hairline-soft transition-colors"
                    >
                      {sub.name}
                    </Link>
                  ))}
                </div>
              )}

              <div className="pt-1">
                <Link
                  to={section.targetUrl}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-deep text-on-primary text-xs sm:text-sm font-bold transition-colors"
                >
                  <span>{section.ctaText}</span>
                  <ChevronRight size={15} />
                </Link>
              </div>
            </div>

            {/* Airy Product Cards */}
            <div className="lg:col-span-8">
              <div className={`grid ${gridColsClass} gap-4 sm:gap-5 items-stretch`}>
                {displayItems.map((p) => (
                  <ProductCard key={p.productId} product={p} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // LAYOUT C: ACCESSORY (Phụ kiện — chip danh mục con + lưới gọn 5 cột)
  // =========================================================================
  if (section.layout === 'accessory') {
    const displayItems = filteredItems.slice(0, 10);

    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-6 rounded-full bg-primary" aria-hidden="true" />
              <h2 className="text-xl sm:text-2xl font-bold text-ink-deep tracking-tight">
                {section.title}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-steel mt-1 pl-4">
              {section.subtitle}
            </p>
          </div>

          <Link
            to={section.targetUrl}
            className="text-xs sm:text-sm font-bold text-primary hover:text-primary-deep inline-flex items-center gap-1 group self-start md:self-auto shrink-0"
          >
            <span>{section.ctaText}</span>
            <ChevronRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        {/* Subcategory Chips Explorer */}
        {section.subcategories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4 border-b border-hairline-soft">
            <button
              type="button"
              onClick={() => setActiveFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap border ${
                activeFilter === 'ALL'
                  ? 'bg-[#171717] text-white border-[#171717] dark:bg-white dark:text-[#171717]'
                  : 'bg-surface-soft text-charcoal border-hairline-soft hover:border-charcoal/40'
              }`}
            >
              Tất cả ({section.allItems.length})
            </button>

            {activeSubcategories.map((sub) => {
              const isSelected = activeFilter === String(sub.categoryId);
              return (
                <button
                  key={sub.categoryId}
                  type="button"
                  onClick={() => setActiveFilter(String(sub.categoryId))}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap border ${
                    isSelected
                      ? 'bg-primary text-on-primary border-primary font-bold'
                      : 'bg-canvas text-charcoal border-hairline-soft hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {sub.name}
                </button>
              );
            })}

            {section.subcategories
              .filter((sub) => !activeSubcategories.some((a) => a.categoryId === sub.categoryId))
              .map((sub) => (
                <Link
                  key={sub.categoryId}
                  to={`/products?categoryId=${sub.categoryId}`}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-canvas text-steel border border-hairline-soft hover:border-primary/40 hover:text-primary transition-colors whitespace-nowrap"
                >
                  {sub.name}
                </Link>
              ))}
          </div>
        )}

        {/* Compact 5-column Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch">
          {displayItems.map((p) => (
            <ProductCard key={p.productId} product={p} compact={true} />
          ))}
        </div>
      </section>
    );
  }

  // =========================================================================
  // LAYOUT A: SPOTLIGHT (Điện thoại / Laptop — 1 sản phẩm lớn + 4 sản phẩm)
  // =========================================================================
  if (section.layout === 'spotlight') {
    const [featured, ...rest] = filteredItems;
    const secondaryItems = rest.slice(0, 4);

    const content = (
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Distinct Section Header with Brand Quick Filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-7 rounded-full bg-primary" aria-hidden="true" />
              <h2 className="text-xl sm:text-2xl font-extrabold text-ink-deep tracking-tight">
                {section.title}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-steel mt-1 pl-4">
              {section.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {brandFilters.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveFilter('ALL')}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap border ${
                    activeFilter === 'ALL'
                      ? 'bg-[#171717] text-white border-[#171717] dark:bg-white dark:text-[#171717]'
                      : 'bg-canvas text-charcoal border-hairline-soft hover:border-charcoal/40'
                  }`}
                >
                  Tất cả
                </button>
                {brandFilters.map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setActiveFilter(brand)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap border ${
                      activeFilter === brand
                        ? 'bg-primary text-on-primary border-primary font-bold'
                        : 'bg-canvas text-charcoal border-hairline-soft hover:border-primary/40 hover:text-primary'
                    }`}
                  >
                    {brand}
                  </button>
                ))}
              </div>
            )}

            <Link
              to={section.targetUrl}
              className="text-xs sm:text-sm font-bold text-primary hover:text-primary-deep inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary/5 hover:bg-primary/10 transition-colors shrink-0"
            >
              <span>{section.ctaText}</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>

        {/* Asymmetric Spotlight Showcase */}
        {featured && secondaryItems.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            <div className="lg:col-span-5">
              <FeaturedSpotlightCard product={featured} categoryName={section.name} />
            </div>
            <div className="lg:col-span-7 grid grid-cols-2 gap-3 sm:gap-4 items-stretch">
              {secondaryItems.map((p) => (
                <ProductCard key={p.productId} product={p} />
              ))}
            </div>
          </div>
        ) : featured ? (
          <div className="max-w-md">
            <FeaturedSpotlightCard product={featured} categoryName={section.name} />
          </div>
        ) : null}
      </div>
    );

    if (isTintedBand) {
      return (
        <section className="w-full bg-surface-soft/55 border-y border-hairline-soft/70 py-10 sm:py-12">
          {content}
        </section>
      );
    }

    return <section>{content}</section>;
  }

  // =========================================================================
  // LAYOUT B: STANDARD (Máy tính bảng & các danh mục khác — lưới cân đối + nền nhẹ)
  // =========================================================================
  const displayItems = filteredItems.slice(0, 8);
  const adaptiveCols =
    displayItems.length === 1
      ? 'grid-cols-1 max-w-xs'
      : displayItems.length === 2
      ? 'grid-cols-2 max-w-2xl'
      : displayItems.length === 3
      ? 'grid-cols-2 md:grid-cols-3'
      : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';

  return (
    <section className="w-full bg-surface-soft/55 border-y border-hairline-soft/70 py-10 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-canvas border border-hairline-soft text-primary flex items-center justify-center shrink-0 mt-0.5">
              <Icon size={20} />
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-ink-deep tracking-tight">
                {section.title}
              </h2>
              <p className="text-xs sm:text-sm text-steel mt-0.5">
                {section.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {brandFilters.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveFilter('ALL')}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap border ${
                    activeFilter === 'ALL'
                      ? 'bg-[#171717] text-white border-[#171717] dark:bg-white dark:text-[#171717]'
                      : 'bg-canvas text-charcoal border-hairline-soft hover:border-charcoal/40'
                  }`}
                >
                  Tất cả
                </button>
                {brandFilters.map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setActiveFilter(brand)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap border ${
                      activeFilter === brand
                        ? 'bg-primary text-on-primary border-primary font-bold'
                        : 'bg-canvas text-charcoal border-hairline-soft hover:border-primary/40 hover:text-primary'
                    }`}
                  >
                    {brand}
                  </button>
                ))}
              </div>
            )}

            <Link
              to={section.targetUrl}
              className="text-xs sm:text-sm font-bold text-primary hover:text-primary-deep inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-canvas border border-hairline-soft hover:border-primary/40 transition-colors shrink-0"
            >
              <span>{section.ctaText}</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>

        <div className={`grid ${adaptiveCols} gap-3.5 sm:gap-5 items-stretch`}>
          {displayItems.map((p) => (
            <ProductCard key={p.productId} product={p} />
          ))}
        </div>
      </div>
    </section>
  );
};
