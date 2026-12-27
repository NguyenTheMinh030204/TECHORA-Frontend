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

type ShowcaseScaleTier = 'hero' | 'medium' | 'compact';

interface ShowcasePresetItem {
  productId: number;
  name: string;
  imageUrl: string;
  tier: ShowcaseScaleTier;
}

export const VERIFIED_SHOWCASE_ASSETS: Record<number, string> = {
  1: '/assets/showcase/p1.png',   // iPhone 16 Pro Max
  6: '/assets/showcase/p6.png',   // Samsung Galaxy S25 Ultra 5G
  11: '/assets/showcase/p11.png', // Xiaomi 15 Ultra 5G
  14: '/assets/showcase/p14.png', // OPPO Find X8 Pro 5G
  17: '/assets/showcase/p17.png', // MacBook Air 15 inch
  18: '/assets/showcase/p18.png', // MacBook Pro 14 inch M4 Pro
  19: '/assets/showcase/p19.png', // ASUS ROG Strix G16
  24: '/assets/showcase/p24.png', // Dell Inspiron 15
  26: '/assets/showcase/p26.png', // ASUS Zenbook 14 OLED
  28: '/assets/showcase/p28.png', // iPad Air 6 M2
  29: '/assets/showcase/p29.png', // iPad Pro M4
  31: '/assets/showcase/p31.png', // Samsung Galaxy Tab S10+
  33: '/assets/showcase/p33.png', // Xiaomi Pad 7
  34: '/assets/showcase/p34.png', // Màn hình LG UltraGear
  35: '/assets/showcase/p35.png', // Màn hình Samsung Odyssey G5
  36: '/assets/showcase/p36.png', // Màn hình Dell UltraSharp U2724D
  37: '/assets/showcase/p37.png', // Màn hình ASUS ProArt PA278QV
  38: '/assets/showcase/p38.png', // Apple Mac Mini M4
  39: '/assets/showcase/p39.png', // Apple AirPods Pro 2
  41: '/assets/showcase/p41.png', // Sony WH-1000XM5
  42: '/assets/showcase/p42.png', // JBL Charge 5
  43: '/assets/showcase/p43.png', // Marshall Emberton III
  44: '/assets/showcase/p44.png', // Apple Watch Series 10
  45: '/assets/showcase/p45.png', // Samsung Galaxy Watch7
  46: '/assets/showcase/p46.png', // Garmin Forerunner 265
  47: '/assets/showcase/p47.png', // Củ sạc nhanh Anker Nano II 65W
  49: '/assets/showcase/p49.png', // Logitech MX Master 3S
  50: '/assets/showcase/p50.png', // Bàn phím cơ Logitech G Pro X TKL
};

/**
 * Bộ sắp xếp chuẩn theo tỷ lệ thực tế & nhịp hình tháp cân đối cho từng danh mục
 * (ảnh trung tâm làm điểm nhấn cao nhất, hai bên đối xứng giật cấp hài hòa).
 */
const DEFAULT_SHOWCASE_BY_VARIANT: Record<StripBannerVariant, ShowcasePresetItem[]> = {
  phone: [
    { productId: 14, name: 'OPPO Find X8 Pro 5G', imageUrl: '/assets/showcase/p14.png', tier: 'medium' },
    { productId: 1, name: 'iPhone 16 Pro Max', imageUrl: '/assets/showcase/p1.png', tier: 'hero' },
    { productId: 6, name: 'Samsung Galaxy S25 Ultra 5G', imageUrl: '/assets/showcase/p6.png', tier: 'hero' },
    { productId: 11, name: 'Xiaomi 15 Ultra 5G', imageUrl: '/assets/showcase/p11.png', tier: 'medium' },
  ],
  laptop: [
    { productId: 17, name: 'MacBook Air 15 inch M3', imageUrl: '/assets/showcase/p17.png', tier: 'medium' },
    { productId: 19, name: 'ASUS ROG Strix G16 RTX 4060', imageUrl: '/assets/showcase/p19.png', tier: 'hero' },
    { productId: 26, name: 'ASUS Zenbook 14 OLED UX3405', imageUrl: '/assets/showcase/p26.png', tier: 'medium' },
  ],
  tablet: [
    { productId: 28, name: 'iPad Air 6 M2 11 inch', imageUrl: '/assets/showcase/p28.png', tier: 'medium' },
    { productId: 29, name: 'iPad Pro M4 11 inch OLED', imageUrl: '/assets/showcase/p29.png', tier: 'hero' },
    { productId: 31, name: 'Samsung Galaxy Tab S10+ 5G', imageUrl: '/assets/showcase/p31.png', tier: 'medium' },
    { productId: 33, name: 'Xiaomi Pad 7', imageUrl: '/assets/showcase/p33.png', tier: 'compact' },
  ],
  accessory: [
    { productId: 39, name: 'Tai nghe Apple AirPods Pro 2 USB-C', imageUrl: '/assets/showcase/p39.png', tier: 'compact' },
    { productId: 41, name: 'Tai nghe chụp tai Sony WH-1000XM5', imageUrl: '/assets/showcase/p41.png', tier: 'hero' },
    { productId: 43, name: 'Loa Bluetooth Marshall Emberton III', imageUrl: '/assets/showcase/p43.png', tier: 'medium' },
    { productId: 47, name: 'Củ sạc nhanh Anker Nano II 65W', imageUrl: '/assets/showcase/p47.png', tier: 'compact' },
  ],
  watch: [
    { productId: 44, name: 'Apple Watch Series 10 GPS 42mm', imageUrl: '/assets/showcase/p44.png', tier: 'medium' },
    { productId: 46, name: 'Đồng hồ thông minh Garmin Forerunner 265', imageUrl: '/assets/showcase/p46.png', tier: 'hero' },
    { productId: 45, name: 'Samsung Galaxy Watch7 44mm', imageUrl: '/assets/showcase/p45.png', tier: 'medium' },
  ],
  monitor: [
    { productId: 34, name: 'Màn hình LG UltraGear 27GS75Q 27"', imageUrl: '/assets/showcase/p34.png', tier: 'medium' },
    { productId: 36, name: 'Màn hình Dell UltraSharp U2724D 27"', imageUrl: '/assets/showcase/p36.png', tier: 'hero' },
    { productId: 37, name: 'Màn hình ASUS ProArt PA278QV 27"', imageUrl: '/assets/showcase/p37.png', tier: 'medium' },
    { productId: 38, name: 'Apple Mac Mini M4', imageUrl: '/assets/showcase/p38.png', tier: 'compact' },
  ],
  gaming: [
    { productId: 19, name: 'ASUS ROG Strix G16 RTX 4060', imageUrl: '/assets/showcase/p19.png', tier: 'hero' },
    { productId: 34, name: 'Màn hình LG UltraGear 27GS75Q 27"', imageUrl: '/assets/showcase/p34.png', tier: 'hero' },
    { productId: 50, name: 'Bàn phím cơ Logitech G Pro X TKL Lightspeed', imageUrl: '/assets/showcase/p50.png', tier: 'compact' },
    { productId: 49, name: 'Chuột không dây Logitech MX Master 3S', imageUrl: '/assets/showcase/p49.png', tier: 'compact' },
  ],
  default: [
    { productId: 1, name: 'iPhone 16 Pro Max', imageUrl: '/assets/showcase/p1.png', tier: 'hero' },
    { productId: 17, name: 'MacBook Air 15 inch M3', imageUrl: '/assets/showcase/p17.png', tier: 'hero' },
    { productId: 29, name: 'iPad Pro M4 11 inch OLED', imageUrl: '/assets/showcase/p29.png', tier: 'medium' },
    { productId: 41, name: 'Tai nghe chụp tai Sony WH-1000XM5', imageUrl: '/assets/showcase/p41.png', tier: 'medium' },
  ],
};

/**
 * Chọn sản phẩm showcase từ dữ liệu API (hoặc bộ ảnh chuẩn theo danh mục khi API chưa có ảnh),
 * sắp xếp theo đúng thứ tự bố cục hài hòa thay vì xếp ngẫu nhiên theo thứ tự mảng.
 */
function selectDiverseShowcaseProducts(
  products: Product[],
  failedUrls: Record<string, boolean>,
  variant: StripBannerVariant
): ShowcasePresetItem[] {
  const resolveImageUrl = (productId: number, apiUrl?: string): string => {
    // Ưu tiên ảnh PNG tách nền chuẩn của sub-banner để không bị dính khung nền trắng của ảnh catalog.
    const localAsset = VERIFIED_SHOWCASE_ASSETS[productId] || '';
    if (localAsset && !failedUrls[localAsset]) {
      return localAsset;
    }
    const cleanApi = (apiUrl || '').trim();
    if (cleanApi && !failedUrls[cleanApi]) {
      return cleanApi;
    }
    return '';
  };

  const presetList = DEFAULT_SHOWCASE_BY_VARIANT[variant] || DEFAULT_SHOWCASE_BY_VARIANT.default;
  const maxCount = presetList.length;

  const apiByProductId = new Map<number, Product>();
  for (const p of products) {
    apiByProductId.set(p.productId, p);
  }

  const picked: ShowcasePresetItem[] = [];
  const usedIds = new Set<number>();

  // Ưu tiên lấy đúng bộ sản phẩm theo bố cục cân đối của từng danh mục
  for (const preset of presetList) {
    if (picked.length >= maxCount) break;
    const apiProd = apiByProductId.get(preset.productId);
    const apiUrl = apiProd ? apiProd.thumbnail || apiProd.variants?.[0]?.imageUrl || '' : '';
    const imageUrl = resolveImageUrl(preset.productId, apiUrl);
    if (imageUrl) {
      picked.push({
        productId: preset.productId,
        name: apiProd?.name || preset.name,
        imageUrl,
        tier: preset.tier,
      });
      usedIds.add(preset.productId);
    }
  }

  // Chỉ bổ sung sản phẩm từ API nếu danh mục chưa đủ slot theo cấu hình chuẩn
  const usedBrands = new Set<string>(
    picked
      .map((item) => apiByProductId.get(item.productId)?.brandName?.trim().toLowerCase() || '')
      .filter(Boolean)
  );

  for (const p of products) {
    if (picked.length >= maxCount) break;
    if (usedIds.has(p.productId)) continue;
    const apiUrl = (p.thumbnail || p.variants?.[0]?.imageUrl || '').trim();
    if (!apiUrl || failedUrls[apiUrl]) continue;
    const brand = (p.brandName || '').trim().toLowerCase();
    if (brand && usedBrands.has(brand) && picked.length >= 3) continue;
    picked.push({
      productId: p.productId,
      name: p.name,
      imageUrl: apiUrl,
      tier: picked.length === 1 || picked.length === 2 ? 'hero' : 'medium',
    });
    usedIds.add(p.productId);
    if (brand) usedBrands.add(brand);
  }

  return picked;
}

/** Class chiều cao, độ nổi z-index và khoảng thở hài hòa theo vai trò từng sản phẩm. */
function getShowcaseSlotClasses(item: ShowcasePresetItem, idx: number): string {
  const mobileVisibility = idx >= 4 ? 'hidden sm:flex' : 'flex';
  const tierHeight =
    item.tier === 'hero'
      ? 'h-[136px] sm:h-[156px] lg:h-[168px] z-30'
      : item.tier === 'medium'
      ? 'h-[118px] sm:h-[138px] lg:h-[148px] z-20'
      : 'h-[98px] sm:h-[114px] lg:h-[124px] z-10';

  return `${mobileVisibility} ${tierHeight} min-w-0 items-center justify-center`;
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
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const resolvedLabel = (categoryLabel || title || '').trim();
  const resolvedTitle = (title || categoryLabel || '').trim();
  const resolvedDescription = (description || '').trim();
  const resolvedCta = (ctaLabel || 'Khám phá ngay').trim();
  const hasValidTarget = Boolean(targetUrl && targetUrl.trim());

  const showcaseProducts = useMemo(
    () => selectDiverseShowcaseProducts(products, failedUrls, variant),
    [products, failedUrls, variant]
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
      <div
        aria-hidden="true"
        className="techora-cat-strip-arc-outer pointer-events-none absolute"
      />
      <div
        aria-hidden="true"
        className="techora-cat-strip-arc-inner pointer-events-none absolute"
      />

      <div
        className={`relative z-10 px-5 py-5 sm:px-7 md:py-3 lg:px-8 ${
          hasImages
            ? 'flex flex-col md:grid md:grid-cols-12 md:items-center gap-5 md:gap-4 min-h-[164px] lg:h-[192px]'
            : 'flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-h-[140px]'
        }`}
      >
        {/* Bên trái (~42% trên Desktop): Tiêu đề, mô tả & CTA căn giữa hài hòa */}
        <div
          className={`min-w-0 flex flex-col justify-center gap-2.5 ${
            hasImages ? 'md:col-span-5 md:pr-4' : 'flex-1'
          }`}
        >
          <h3 className="techora-cat-strip-title text-2xl sm:text-[26px] lg:text-[28px] font-black tracking-[-0.03em] leading-[1.12] line-clamp-2 break-words">
            {resolvedTitle}
          </h3>

          {resolvedDescription && (
            <p className="techora-cat-strip-desc text-[13px] sm:text-sm leading-relaxed line-clamp-2 break-words max-w-md">
              {resolvedDescription}
            </p>
          )}

          {hasValidTarget && (
            <div className="pt-1.5">
              <Link
                to={targetUrl!}
                className="group/cta techora-cat-strip-cta inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-extrabold tracking-tight shadow-[0_6px_16px_-4px_rgba(0,0,0,0.32)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-6px_rgba(0,0,0,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--strip-title-color)]"
              >
                <span>{resolvedCta}</span>
                <ArrowRight
                  size={15}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover/cta:translate-x-0.5"
                />
              </Link>
            </div>
          )}
        </div>

        {/* Bên phải (~58% trên Desktop): Cụm Product Showcase căn giữa theo chiều dọc, tách gọn khỏi mép vòng cung */}
        {hasImages && (
          <div className="md:col-span-7 w-full flex items-center justify-center md:pl-16 lg:pl-20 pr-2 sm:pr-4 h-[138px] sm:h-[158px] lg:h-[172px] pt-1 md:pt-0 overflow-visible">
            <div
              className={`w-full h-full flex items-center justify-center ${
                showcaseProducts.length <= 3
                  ? 'gap-4 sm:gap-6 lg:gap-8'
                  : 'gap-2.5 sm:gap-4 lg:gap-5'
              }`}
            >
              {showcaseProducts.map((item, idx) => (
                <Link
                  key={item.productId}
                  to={`/product/${item.productId}`}
                  title={item.name}
                  className={`relative flex transition-transform duration-300 hover:-translate-y-1.5 hover:scale-[1.06] hover:z-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] rounded-lg ${getShowcaseSlotClasses(
                    item,
                    idx
                  )}`}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    className={`techora-cat-strip-product-img max-h-full max-w-full w-auto object-contain select-none ${
                      item.imageUrl.startsWith('/assets/showcase/') ? '' : 'mix-blend-multiply'
                    }`}
                    onError={() =>
                      setFailedUrls((prev) => ({ ...prev, [item.imageUrl]: true }))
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
