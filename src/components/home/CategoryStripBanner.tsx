import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Product } from '../../types/product';

export type StripBannerVariant =
  | 'phone'
  | 'laptop'
  | 'tablet'
  | 'monitor'
  | 'gaming'
  | 'accessory'
  | 'watch'
  | 'default';

export function resolveStripBannerVariant(categoryKeyOrTitle?: string): StripBannerVariant {
  // Chuẩn hóa bỏ dấu tiếng Việt để khớp cả slug không dấu lẫn tên danh mục từ API.
  const norm = (categoryKeyOrTitle || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

  if (!norm) return 'default';
  if (norm === 'phone' || norm.includes('dien thoai') || norm.includes('dien-thoai') || norm.includes('smartphone')) {
    return 'phone';
  }
  if (norm === 'laptop' || norm.includes('laptop') || norm.includes('macbook')) {
    return 'laptop';
  }
  if (norm === 'tablet' || norm.includes('may tinh bang') || norm.includes('may-tinh-bang') || norm.includes('ipad')) {
    return 'tablet';
  }
  if (norm === 'monitor' || norm.includes('man hinh') || norm.includes('man-hinh') || /\bpc\b/.test(norm) || norm.includes('-pc')) {
    return 'monitor';
  }
  if (norm === 'gaming' || norm.includes('gaming')) {
    return 'gaming';
  }
  if (norm === 'watch' || norm.includes('dong ho') || norm.includes('dong-ho') || norm.includes('smartwatch') || norm.includes('watch')) {
    return 'watch';
  }
  if (norm === 'accessory' || norm.includes('phu kien') || norm.includes('phu-kien') || norm.includes('am thanh') || norm.includes('am-thanh') || norm.includes('audio')) {
    return 'accessory';
  }
  return 'default';
}

export interface CategoryStripBannerProps {
  categoryKey: string;
  categoryLabel?: string;
  title?: string;
  description?: string;
  targetUrl?: string;
  ctaLabel?: string;
  products?: Product[];
}

/**
 * Chọn tối đa 4 sản phẩm thực tế có hình ảnh trong nhóm, ưu tiên đa dạng thương hiệu
 * để tránh lặp lại nhiều mẫu giống nhau trên cùng một banner.
 */
function selectDiverseShowcaseProducts(
  products: Product[],
  failedMap: Record<number, boolean>,
  maxCount: number
): Array<{ productId: number; name: string; imageUrl: string }> {
  const withImg = products
    .map((p) => {
      const imageUrl = (p.thumbnail || p.variants?.[0]?.imageUrl || '').trim();
      return {
        productId: p.productId,
        name: p.name,
        brand: (p.brandName || '').trim().toLowerCase(),
        imageUrl,
      };
    })
    .filter((item) => item.imageUrl !== '' && !failedMap[item.productId]);

  const picked: Array<{ productId: number; name: string; imageUrl: string }> = [];
  const usedIds = new Set<number>();
  const usedBrands = new Set<string>();

  // Vòng 1: ưu tiên mỗi thương hiệu lấy 1 sản phẩm đại diện
  for (const item of withImg) {
    if (picked.length >= maxCount) break;
    if (item.brand && !usedBrands.has(item.brand)) {
      picked.push({ productId: item.productId, name: item.name, imageUrl: item.imageUrl });
      usedIds.add(item.productId);
      usedBrands.add(item.brand);
    }
  }

  // Vòng 2: bổ sung thêm sản phẩm khác trong danh mục cho đủ 3–4 ảnh
  for (const item of withImg) {
    if (picked.length >= maxCount) break;
    if (!usedIds.has(item.productId)) {
      picked.push({ productId: item.productId, name: item.name, imageUrl: item.imageUrl });
      usedIds.add(item.productId);
    }
  }

  return picked;
}

/** Style bố cục chồng lớp theo số lượng ảnh để tạo chiều sâu thị giác trên showcase. */
function getShowcaseSlotClasses(idx: number, total: number): string {
  if (total === 1) {
    return 'h-[136px] sm:h-[152px] z-20 scale-105';
  }
  if (total === 2) {
    return idx === 0
      ? 'h-[126px] sm:h-[148px] z-20 -mr-3 -rotate-2'
      : 'h-[112px] sm:h-[132px] z-10 rotate-3';
  }
  if (total === 3) {
    if (idx === 0) return 'h-[104px] sm:h-[122px] z-10 -mr-5 sm:-mr-6 -rotate-3 opacity-95';
    if (idx === 1) return 'h-[134px] sm:h-[156px] z-30 scale-[1.03]';
    return 'h-[110px] sm:h-[128px] z-20 -ml-5 sm:-ml-6 rotate-3 opacity-95';
  }
  // 4 sản phẩm: ảnh thứ 2 làm tâm điểm cao nhất, 2 bên giật cấp và ảnh thứ 4 hiện từ tablet trở lên
  if (idx === 0) return 'h-[98px] sm:h-[116px] z-10 -mr-4 sm:-mr-6 -rotate-3 opacity-95';
  if (idx === 1) return 'h-[132px] sm:h-[156px] z-30 scale-[1.04]';
  if (idx === 2) return 'h-[112px] sm:h-[134px] z-20 -ml-4 sm:-ml-6 rotate-2';
  return 'hidden sm:flex h-[108px] z-10 -ml-5 rotate-3 opacity-95';
}

export const CategoryStripBanner: React.FC<CategoryStripBannerProps> = ({
  categoryKey,
  categoryLabel,
  title,
  description,
  targetUrl,
  ctaLabel,
  products = [],
}) => {
  const primaryVariant = resolveStripBannerVariant(categoryKey);
  const variant =
    primaryVariant !== 'default'
      ? primaryVariant
      : resolveStripBannerVariant(title || categoryLabel);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const resolvedLabel = (categoryLabel || title || '').trim();
  const resolvedTitle = (title || categoryLabel || '').trim();
  const resolvedDescription = (description || '').trim();
  const resolvedCta = (ctaLabel || 'Khám phá ngay').trim();
  const hasValidTarget = Boolean(targetUrl && targetUrl.trim());

  const activeBrands = useMemo(() => {
    const unique = new Set<string>();
    for (const p of products) {
      const b = p.brandName?.trim();
      if (b && b.toLowerCase() !== 'khác') {
        unique.add(b);
      }
      if (unique.size >= 4) break;
    }
    return Array.from(unique);
  }, [products]);

  const showcaseProducts = useMemo(
    () => selectDiverseShowcaseProducts(products, failedImages, 4),
    [products, failedImages]
  );

  if (!resolvedTitle && !resolvedLabel) return null;

  const hasImages = showcaseProducts.length > 0;

  return (
    <div
      role="region"
      aria-label={resolvedTitle || resolvedLabel}
      data-banner-variant={variant}
      className="techora-cat-strip relative mb-5 rounded-2xl overflow-hidden"
    >
      {/* Hai vòng cung lệch tâm tạo dải lưỡi liềm thuôn mượt bằng 100% màu đặc */}
      {hasImages && (
        <>
          <div
            aria-hidden="true"
            className="techora-cat-strip-arc-outer pointer-events-none absolute"
          />
          <div
            aria-hidden="true"
            className="techora-cat-strip-arc-inner pointer-events-none absolute"
          />
        </>
      )}

      <div
        className={`relative z-10 px-5 py-5 sm:px-7 sm:py-5 lg:px-8 ${
          hasImages
            ? 'flex flex-col md:grid md:grid-cols-12 md:items-center gap-5 md:gap-4 min-h-[164px] lg:h-[184px]'
            : 'flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-h-[140px]'
        }`}
      >
        {/* Bên trái (~42% trên Desktop): Phân cấp nội dung & CTA */}
        <div
          className={`min-w-0 space-y-2 ${
            hasImages ? 'md:col-span-5' : 'flex-1'
          }`}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className="techora-cat-strip-eyebrow text-[11px] font-bold uppercase tracking-[0.14em] truncate max-w-full">
              {activeBrands.length > 0 ? activeBrands.join(' · ') : resolvedLabel}
            </span>
            {products.length > 0 && (
              <span className="techora-cat-strip-badge inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 shadow-xs">
                {products.length} sản phẩm
              </span>
            )}
          </div>

          <h3 className="techora-cat-strip-title text-xl sm:text-2xl font-black tracking-[-0.025em] leading-[1.15] line-clamp-2 break-words">
            {resolvedTitle}
          </h3>

          {resolvedDescription && (
            <p className="techora-cat-strip-desc text-xs sm:text-[13px] leading-relaxed line-clamp-2 break-words">
              {resolvedDescription}
            </p>
          )}

          {hasValidTarget && (
            <div className="pt-1.5">
              <Link
                to={targetUrl!}
                className="group/cta techora-cat-strip-cta inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold tracking-tight shadow-[0_6px_16px_-4px_rgba(0,0,0,0.32)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-6px_rgba(0,0,0,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--strip-title-color)]"
              >
                <span>{resolvedCta}</span>
                <ArrowRight
                  size={14}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover/cta:translate-x-0.5"
                />
              </Link>
            </div>
          )}
        </div>

        {/* Bên phải (~58% trên Desktop): Product Showcase xếp lớp trực tiếp trên vòng cung sáng */}
        {hasImages && (
          <div className="md:col-span-7 flex items-end justify-center md:justify-end h-[126px] sm:h-[148px] lg:h-[164px] pt-1 md:pt-0 overflow-visible">
            <div className="flex items-end justify-center md:justify-end max-w-full">
              {showcaseProducts.map((item, idx) => (
                <Link
                  key={item.productId}
                  to={`/product/${item.productId}`}
                  title={item.name}
                  className={`relative flex items-end justify-center shrink-0 transition-transform duration-300 hover:-translate-y-2 hover:scale-[1.06] hover:z-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] rounded-lg ${getShowcaseSlotClasses(
                    idx,
                    showcaseProducts.length
                  )}`}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className="techora-cat-strip-product-img max-h-full max-w-[115px] sm:max-w-[140px] lg:max-w-[168px] w-auto object-contain select-none"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.productId]: true }))
                    }
                  />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
