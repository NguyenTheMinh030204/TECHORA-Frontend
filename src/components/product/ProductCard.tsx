import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Product } from '../../types/product';
import { PriceDisplay, formatVND } from '../common/PriceDisplay';
import { RatingStars } from '../common/RatingStars';
import { Heart, Gift, ShieldCheck, Zap, Smartphone, Laptop, Tablet, Headphones, Watch, Package } from 'lucide-react';
import { useWishlistStore } from '../../stores/wishlistStore';
import { useToastStore } from '../../stores/toastStore';
import { useNoelStore } from '../../stores/noelStore';

function resolveCategoryPlaceholder(categoryName?: string): { Icon: React.ElementType; label: string } {
  const name = (categoryName || '').toLowerCase();
  if (name.includes('điện thoại') || name.includes('phone') || name.includes('iphone') || name.includes('galaxy')) {
    return { Icon: Smartphone, label: 'Điện thoại' };
  }
  if (name.includes('laptop') || name.includes('macbook') || name.includes('pc')) {
    return { Icon: Laptop, label: 'Laptop' };
  }
  if (name.includes('máy tính bảng') || name.includes('tablet') || name.includes('ipad')) {
    return { Icon: Tablet, label: 'Máy tính bảng' };
  }
  if (name.includes('đồng hồ') || name.includes('watch') || name.includes('garmin')) {
    return { Icon: Watch, label: 'Đồng hồ thông minh' };
  }
  if (name.includes('phụ kiện') || name.includes('tai nghe') || name.includes('loa') || name.includes('sạc') || name.includes('cáp')) {
    return { Icon: Headphones, label: 'Phụ kiện công nghệ' };
  }
  return { Icon: Package, label: categoryName?.trim() || 'Thiết bị công nghệ' };
}

interface ProductCardProps {
  product: Product;
  compact?: boolean;
  flashSaleTheme?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(({ product, compact = false, flashSaleTheme = false }) => {
  const defaultVariant = product.variants[0];

  const { minPrice, maxPrice, isMultiPrice, ramOptions, romOptions, displaySpec, chipSpec, secondaryImage } =
    useMemo(() => {
      const prices = product.variants
        .map((v) => (v.salePrice > 0 ? v.salePrice : v.listPrice || 0))
        .filter((p) => p > 0);
      const min = prices.length > 0 ? Math.min(...prices) : defaultVariant?.salePrice || 0;
      const max = prices.length > 0 ? Math.max(...prices) : defaultVariant?.salePrice || 0;
      const rams = Array.from(
        new Set(product.variants.map((v) => v.ramGb).filter((r): r is number => typeof r === 'number' && r > 0))
      ).sort((a, b) => a - b);
      const roms = Array.from(
        new Set(product.variants.map((v) => v.romGb).filter((r): r is number => typeof r === 'number' && r > 0))
      ).sort((a, b) => a - b);

      const screen = product.specGroups?.find((g) => g.groupName.toLowerCase().includes('màn'))?.items[0]?.value || '';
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

      const primaryImg = product.thumbnail || defaultVariant?.imageUrl || '';
      const altImg = product.gallery?.find((img) => img && img !== primaryImg) || '';

      return {
        minPrice: min,
        maxPrice: max,
        isMultiPrice: min > 0 && max > min,
        ramOptions: rams,
        romOptions: roms,
        displaySpec: screen,
        chipSpec: chip,
        secondaryImage: altImg,
      };
    }, [product.variants, product.specGroups, product.thumbnail, product.gallery, defaultVariant]);

  const salePrice = defaultVariant?.salePrice || minPrice || 0;
  const listPrice = defaultVariant?.listPrice || 0;
  const effectiveSalePrice = isMultiPrice ? minPrice : salePrice;
  const discountPercent =
    listPrice > effectiveSalePrice && listPrice > 0
      ? Math.round(((listPrice - effectiveSalePrice) / listPrice) * 100)
      : 0;
  const primaryDisplayImage = product.thumbnail || defaultVariant?.imageUrl || '';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [primaryDisplayImage]);

  const { Icon: PlaceholderIcon, label: placeholderLabel } = useMemo(
    () => resolveCategoryPlaceholder(product.categoryName),
    [product.categoryName]
  );

  const isFavorited = useWishlistStore((s) => s.productIds.includes(product.productId));
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist);
  const showToast = useToastStore((s) => s.showToast);
  const isNoel = useNoelStore((s) => s.isNoel);

  const isInactive =
    product.status === 'INACTIVE' || product.status === 'DISCONTINUED' || (product as any).isActive === false;

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token) {
      toggleWishlist(product.productId);
      return;
    }
    const nextIsFavorited = toggleWishlist(product.productId);
    if (nextIsFavorited !== isFavorited) {
      showToast(
        nextIsFavorited
          ? `Đã lưu "${product.name}" vào danh sách yêu thích!`
          : `Đã bỏ "${product.name}" khỏi danh sách yêu thích`,
        'info'
      );
    }
  };

  const hasReviews = (product.reviewCount ?? 0) > 0 || (product.rating ?? 0) > 0;

  const specSummaryItems = useMemo(() => {
    const list: string[] = [];
    if (ramOptions.length > 0 && romOptions.length > 0) {
      const ramLabel = `${ramOptions[0]}GB`;
      const romLabel = romOptions.map((r) => (r >= 1024 ? '1TB' : `${r}GB`)).join('/');
      list.push(`${ramLabel} · ${romLabel}`);
    } else if (ramOptions.length > 0) {
      list.push(`${ramOptions[0]}GB RAM`);
    } else if (romOptions.length > 0) {
      list.push(romOptions.map((r) => (r >= 1024 ? '1TB' : `${r}GB`)).join(' / '));
    }
    if (displaySpec) {
      list.push(displaySpec.split('-')[0].trim());
    }
    if (!compact && chipSpec && list.length < 3) {
      list.push(chipSpec);
    }
    return list.slice(0, compact ? 2 : 3);
  }, [ramOptions, romOptions, displaySpec, chipSpec, compact]);

  return (
    <div
      className={`group ng-card-lift rounded-2xl flex flex-col justify-between relative h-full w-full overflow-hidden transition-all duration-200 ${
        flashSaleTheme
          ? 'flash-sale-card bg-white text-[#171717] border border-[#F3C6C8] hover:border-[#FFC928] shadow-[0_2px_10px_rgba(110,12,17,0.14)] hover:shadow-[0_10px_22px_rgba(110,12,17,0.22)] p-3.5'
          : `bg-canvas text-ink border shadow-xs ${
              isNoel
                ? 'border-[#C5A46A]/45 hover:border-[#C5A46A] hover:shadow-[0_12px_26px_-14px_rgba(20,69,47,0.24)]'
                : 'border-hairline-soft hover:border-primary/40 hover:shadow-summary'
            } ${compact ? 'p-3' : 'p-4'}`
      } ${isInactive ? 'opacity-90' : ''}`}
    >
      {/* Dải nhấn mảnh Champagne Gold – Pine Green trên mép card khi bật Christmas Mode */}
      {isNoel && !flashSaleTheme && (
        <span
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#14452F]/75 via-[#C5A46A] to-[#741D27]/75 pointer-events-none"
        />
      )}

      {/* Hàng badge trạng thái & nút yêu thích */}
      <div className={`flex items-center justify-between gap-2 z-10 ${compact ? 'mb-2 min-h-[24px]' : 'mb-2.5 min-h-[28px]'}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {isInactive ? (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
              Ngừng kinh doanh
            </span>
          ) : (
            <>
              {product.isFlashSale && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                    flashSaleTheme
                      ? 'bg-[#FFC928] text-[#171717]'
                      : isNoel
                      ? 'bg-[#741D27] text-[#F7F2E9]'
                      : 'bg-amber-400 text-[#171717]'
                  }`}
                >
                  <Zap
                    size={11}
                    className={
                      flashSaleTheme
                        ? 'fill-[#171717] text-[#171717]'
                        : isNoel
                        ? 'fill-[#DFC07F] text-[#DFC07F]'
                        : 'fill-[#171717] text-[#171717]'
                    }
                  />
                  <span>{flashSaleTheme && discountPercent > 0 ? `-${discountPercent}%` : 'Flash Sale'}</span>
                </span>
              )}
              {product.isInstallment0 && !compact && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                    isNoel
                      ? 'bg-[#14452F]/10 dark:bg-[#14452F]/40 text-[#14452F] dark:text-[#A7E3C3] border-[#14452F]/20 dark:border-[#2A7A56]/50'
                      : 'bg-surface-soft text-charcoal border-hairline-soft'
                  }`}
                >
                  Trả góp 0%
                </span>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          aria-label={isFavorited ? `Bỏ yêu thích ${product.name}` : `Yêu thích ${product.name}`}
          aria-pressed={isFavorited}
          onClick={handleFavoriteClick}
          className={`${compact ? 'w-7 h-7' : 'w-8 h-8'} rounded-full flex items-center justify-center shrink-0 transition-colors ${
            isFavorited
              ? 'text-critical bg-critical/10 border border-critical/50'
              : 'text-steel hover:text-critical hover:bg-surface-soft border border-hairline-soft/80'
          }`}
        >
          <Heart
            key={isFavorited ? 'fav' : 'unfav'}
            size={compact ? 13 : 14}
            className={isFavorited ? 'fill-critical ng-heart-pop' : ''}
          />
        </button>
      </div>

      {/* Vùng ảnh sản phẩm thoáng, sạch, không vật thể trang trí đè lên ảnh */}
      <Link
        to={`/product/${product.productId}`}
        viewTransition
        className={`block relative overflow-hidden flex items-center justify-center w-full rounded-xl transition-colors ${
          flashSaleTheme
            ? 'flash-sale-image-stage bg-[#FFF7F7] border border-[#F3C6C8]/50 p-3 h-36 sm:h-40'
            : `product-image-stage ${
                isNoel
                  ? 'bg-[#FAF8F4] dark:bg-surface-soft border border-[#C5A46A]/20 dark:border-neutral-700/60'
                  : 'bg-[#F8F8F9] dark:bg-surface-soft/80'
              } ${compact ? 'p-3 h-36 sm:h-40' : 'p-4 h-44 sm:h-52'}`
        }`}
      >
        {!primaryDisplayImage || imgFailed ? (
          <div className="relative z-[2] flex flex-col items-center justify-center gap-2 text-steel select-none px-3 text-center">
            <div
              className={`${compact ? 'w-12 h-12' : 'w-14 h-14'} rounded-2xl flex items-center justify-center border ${
                isNoel && !flashSaleTheme
                  ? 'bg-[#F7F2E9] dark:bg-canvas/70 border-[#C5A46A]/40 text-[#14452F] dark:text-[#DFC07F]'
                  : 'bg-canvas/85 border-hairline-soft/80 text-steel/75'
              }`}
            >
              <PlaceholderIcon size={compact ? 22 : 26} strokeWidth={1.6} />
            </div>
            <div className="space-y-0.5">
              <span className="block text-[11px] font-semibold text-charcoal/80 dark:text-ink/80 line-clamp-1">
                {placeholderLabel}
              </span>
              {product.brandName && (
                <span className="block text-[10px] font-medium uppercase tracking-wider text-steel/75 line-clamp-1">
                  {product.brandName}
                </span>
              )}
            </div>
          </div>
        ) : (
          <img
            src={primaryDisplayImage}
            alt={product.name}
            width={200}
            height={200}
            loading="lazy"
            decoding="async"
            className={`relative z-[2] max-h-full max-w-full object-contain mix-blend-multiply transition-transform duration-300 ${
              secondaryImage ? 'group-hover:opacity-0 group-hover:scale-105' : 'group-hover:scale-105'
            }`}
            onError={() => setImgFailed(true)}
          />
        )}
        {secondaryImage && !imgFailed && primaryDisplayImage && (
          <img
            src={secondaryImage}
            alt={`${product.name} góc nhìn khác`}
            loading="lazy"
            decoding="async"
            className="absolute inset-3 z-[2] m-auto max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] object-contain mix-blend-multiply opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        )}
      </Link>

      {/* Thông tin sản phẩm với thứ bậc thị giác rõ ràng */}
      <div className={`flex flex-col flex-1 justify-between ${compact ? 'pt-2.5 space-y-2' : 'pt-3 space-y-2.5'}`}>
        <div className="space-y-1.5">
          {/* Thương hiệu / danh mục */}
          <div className="flex items-center justify-between gap-2 min-h-[16px]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-steel truncate">
              {product.brandName || product.categoryName || 'TECHORA'}
            </span>
          </div>

          {/* Tên sản phẩm */}
          <Link to={`/product/${product.productId}`} className="block">
            <h3
              className={`font-bold line-clamp-2 leading-snug transition-colors ${
                flashSaleTheme
                  ? 'text-[#171717] hover:text-[#9E1118] text-[13px] sm:text-sm min-h-[2.45rem]'
                  : `text-ink-deep hover:text-primary ${
                      compact ? 'text-[13px] min-h-[2.35rem]' : 'text-sm sm:text-[15px] min-h-[2.6rem]'
                    }`
              }`}
            >
              {product.name}
            </h3>
          </Link>

          {/* 1 dòng thông số chọn lọc, không viền nặng */}
          <div className={`flex flex-wrap items-center gap-1.5 ${compact ? 'min-h-[22px]' : 'min-h-[24px]'}`}>
            {specSummaryItems.length > 0 ? (
              specSummaryItems.map((spec, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-medium text-charcoal/85 dark:text-steel bg-surface-soft px-2 py-0.5 rounded-md truncate max-w-[155px]"
                >
                  {spec}
                </span>
              ))
            ) : (
              <span className="text-[11px] font-medium text-steel bg-surface-soft/75 px-2 py-0.5 rounded-md truncate">
                {product.categoryName?.trim() || 'Chính hãng'}
              </span>
            )}
          </div>
        </div>

        {/* Khu vực giá bán, chính sách & đánh giá */}
        <div className="space-y-2 pt-1">
          <div className={`${compact ? 'min-h-[34px]' : 'min-h-[40px]'} flex flex-col justify-center`}>
            {flashSaleTheme ? (
              <div className="space-y-0.5">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  {isMultiPrice && <span className="text-[11px] font-medium text-[#737373]">Từ</span>}
                  <span className="text-base font-extrabold text-[#B4161E] tabular-nums">
                    {formatVND(effectiveSalePrice)}
                  </span>
                </div>
                {listPrice > effectiveSalePrice && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-[#737373] line-through tabular-nums">
                      {formatVND(listPrice)}
                    </span>
                    {discountPercent > 0 && (
                      <span className="text-[10px] font-bold text-[#B4161E] bg-[#FFF5F5] border border-[#F3C6C8] px-1.5 py-0.5 rounded">
                        -{discountPercent}%
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : isMultiPrice ? (
              <div className="space-y-0.5">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-[11px] font-medium text-steel">Từ</span>
                  <span
                    className={`${compact ? 'text-[15px]' : 'text-base sm:text-[17px]'} font-extrabold tabular-nums ${
                      listPrice > minPrice ? 'text-primary' : 'text-ink-deep'
                    }`}
                  >
                    {formatVND(minPrice)}
                  </span>
                  {discountPercent > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        isNoel ? 'bg-[#741D27] text-[#F7F2E9]' : 'bg-[#FFC928] text-[#171717]'
                      }`}
                    >
                      -{discountPercent}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {listPrice > minPrice && (
                    <span className="text-xs text-steel line-through tabular-nums">
                      {formatVND(listPrice)}
                    </span>
                  )}
                  {!compact && <span className="text-[11px] text-steel">(Đến {formatVND(maxPrice)})</span>}
                </div>
              </div>
            ) : (
              <PriceDisplay salePrice={salePrice} listPrice={listPrice > salePrice ? listPrice : undefined} size="sm" />
            )}
          </div>

          {flashSaleTheme && (
            <Link
              to={`/product/${product.productId}`}
              viewTransition
              className="w-full inline-flex items-center justify-center py-2 px-3 rounded-lg bg-[#B4161E] hover:bg-[#9E1118] active:bg-[#7A0C12] text-white text-xs font-bold tracking-tight transition-colors"
            >
              Mua ngay
            </Link>
          )}

          {!compact && (
            <div className="min-h-[20px] flex items-center gap-1.5 text-[11px] text-steel">
              {product.giftDescription ? (
                <>
                  <Gift
                    size={13}
                    className={`flex-shrink-0 ${isNoel ? 'text-[#14452F] dark:text-[#DFC07F]' : 'text-primary'}`}
                  />
                  <span className="truncate text-charcoal dark:text-ink/90">{product.giftDescription}</span>
                </>
              ) : (
                <>
                  <ShieldCheck
                    size={13}
                    className={`flex-shrink-0 ${isNoel ? 'text-[#14452F] dark:text-[#DFC07F]' : 'text-primary'}`}
                  />
                  <span className="truncate">Bảo hành chính hãng, đầy đủ hóa đơn</span>
                </>
              )}
            </div>
          )}

          {(hasReviews || typeof product.soldCount === 'number') && (
            <div
              className={`flex items-center justify-between gap-2 text-[11px] border-t ${
                isNoel && !flashSaleTheme ? 'border-[#C5A46A]/25' : 'border-hairline-soft/60'
              } ${compact ? 'pt-1.5 min-h-[22px]' : 'pt-2 min-h-[26px]'}`}
            >
              {hasReviews ? (
                <RatingStars
                  rating={product.rating}
                  reviewCount={product.reviewCount}
                  hideCount={compact}
                  compact={compact}
                  size={compact ? 11 : 12}
                />
              ) : (
                <span className="text-[11px] text-steel/75">Chưa có đánh giá</span>
              )}
              {typeof product.soldCount === 'number' && (
                <span className="text-steel font-medium text-[11px] tabular-nums shrink-0">
                  Đã bán {product.soldCount}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
ProductCard.displayName = 'ProductCard';
