import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { productService, applyActivePromotionsToProducts } from '../services/productService';
import { categoryService, CategoryItem } from '../services/categoryService';
import { promotionService } from '../services/promotionService';
import { Product, Brand } from '../types/product';
import {
  DEFAULT_ROOT_CATEGORIES,
  resolveLegacyCategoryKey,
  getRootCategoryPath,
  collectCategoryTreeIds,
  productMatchesCategoryBranch,
  rankHotProducts,
} from '../utils/categoryUtils';
import { ProductCardSkeleton } from '../components/product/ProductCardSkeleton';
import { BrandsSection } from '../components/home/BrandsSection';
import { FlashSaleSection } from '../components/home/FlashSaleSection';
import { FeaturedPhonesSection } from '../components/home/FeaturedPhonesSection';
import { LaptopSection, TabletSection } from '../components/home/LaptopTabletSections';
import { AccessoriesSection, ExtraCategorySection } from '../components/home/AccessoriesSection';
import { NewAndBestSellerSection } from '../components/home/NewAndBestSellerSection';
import { useNoelStore } from '../stores/noelStore';
import { useStorefrontRevalidate } from '../hooks/useStorefrontRevalidate';
import { NoelPineTreeSvg } from '../components/common/NoelOverlay';
import {
  Zap,
  ChevronRight,
  ChevronLeft,
  Laptop,
} from 'lucide-react';

interface HeroBannerSlide {
  id: number;
  title: string;
  subtitle: string;
  tag: string;
  bottomBadge: string;
  bottomText: string;
  minioUrl: string;
  fallbackUrl: string;
  targetUrl: string;
  ctaText: string;
  type: 'FLASH_SALE' | 'LAPTOP_PC' | string;
  icon: typeof Zap;
}

interface BackendBannerDto {
  id?: number;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  targetUrl?: string;
  ctaText?: string;
  type?: string;
}

const HERO_BANNERS: HeroBannerSlide[] = [
  {
    id: 1,
    title: 'GIỜ VÀNG FLASH SALE',
    subtitle: 'Săn ưu đãi cực hấp dẫn – Đón công nghệ mới',
    tag: 'Ưu đãi hôm nay',
    bottomBadge: 'FLASH SALE',
    bottomText: 'Giảm đến 50% • Cam kết chính hãng 100% • Giữ giá 30 phút',
    minioUrl: '/banners/banner1.jpg',
    fallbackUrl: '/banners/banner1.png',
    targetUrl: '/products?sale=true',
    ctaText: 'Săn Flash Sale ngay',
    type: 'FLASH_SALE',
    icon: Zap,
  },
  {
    id: 2,
    title: 'Laptop hiệu năng cao',
    subtitle: 'Hiệu năng vượt trội • Phục vụ học tập và công việc',
    tag: 'Đón đầu công nghệ',
    bottomBadge: 'HIỆU NĂNG CAO',
    bottomText: 'Trả góp 0% lãi suất • Bảo hành 24 tháng • Quà tặng tới 2.000.000đ',
    minioUrl: '/banners/banner2.jpg',
    fallbackUrl: '/banners/banner2.png',
    targetUrl: '/products?category=laptop',
    ctaText: 'Khám phá ngay',
    type: 'LAPTOP_PC',
    icon: Laptop,
  },
];

export const HomePage: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [categoriesTree, setCategoriesTree] = useState<CategoryItem[]>(DEFAULT_ROOT_CATEGORIES);
  const [banners, setBanners] = useState<HeroBannerSlide[]>(HERO_BANNERS);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [flashSaleEndAt, setFlashSaleEndAt] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handleChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const fetchData = async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    const [allProducts, allBrands, featuredFlashSale, activePromos, topSellers, catsRes, bannersRes] = await Promise.all([
        productService.getProducts(),
        productService.getBrands(),
        productService.getFeaturedProducts('FLASH_SALE', 12).catch(() => []),
        promotionService.getActivePromotions().catch(() => []),
        productService.getFeaturedProducts('BEST_SELLER', 24).catch(() => []),
        categoryService.getCategories(false).catch(() => ({ data: [] })),
        apiClient.get<{ success?: boolean; data?: BackendBannerDto[] }>('/banners').catch(() => null),
      ]);
      const rawBanners = bannersRes?.data?.data;
      if (Array.isArray(rawBanners) && rawBanners.length > 0) {
        const mappedBanners: HeroBannerSlide[] = rawBanners.map((b, idx) => {
          const fallback =
            HERO_BANNERS.find((hb) => hb.type === b.type || hb.id === Number(b.id)) ||
            HERO_BANNERS[idx % HERO_BANNERS.length];
          const bannerType = b.type || fallback.type;
          const isFlash = bannerType === 'FLASH_SALE';
          return {
            id: Number(b.id) || idx + 1,
            title: b.title || fallback.title,
            subtitle: b.subtitle || fallback.subtitle,
            tag: fallback.tag,
            bottomBadge: isFlash
              ? 'FLASH SALE'
              : bannerType === 'LAPTOP_PC'
              ? 'HIỆU NĂNG CAO'
              : (b.title || fallback.bottomBadge),
            bottomText: b.subtitle || fallback.bottomText,
            minioUrl: b.imageUrl || fallback.minioUrl,
            fallbackUrl: fallback.fallbackUrl,
            targetUrl: b.targetUrl || fallback.targetUrl,
            ctaText: b.ctaText || fallback.ctaText,
            type: bannerType,
            icon: isFlash ? Zap : Laptop,
          };
        });
        setBanners(mappedBanners);
        setCurrentBannerSlide(0);
      }
      let mergedProducts = [...allProducts];
      // Backend fallback trả best-seller (không có promotion) khi không có chiến dịch đang chạy -> bỏ qua
      if (featuredFlashSale && featuredFlashSale.length > 0) {
        featuredFlashSale.filter(fp => fp.isFlashSale).forEach(fp => {
          const idx = mergedProducts.findIndex(p => p.productId === fp.productId);
          if (idx !== -1) {
            mergedProducts[idx] = { ...mergedProducts[idx], isFlashSale: true };
          } else {
            mergedProducts.unshift({ ...fp, isFlashSale: true });
          }
        });
      }
      let finalBestSellers = topSellers;
      if (activePromos && activePromos.length > 0) {
        const soonestEnd = activePromos
          .map(p => p.endAt)
          .filter(d => Boolean(d) && new Date(d).getTime() > Date.now())
          .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];
        if (soonestEnd) setFlashSaleEndAt(soonestEnd);
        mergedProducts = await applyActivePromotionsToProducts(mergedProducts, activePromos);
        finalBestSellers = await applyActivePromotionsToProducts(topSellers, activePromos);
      }
      setProducts(mergedProducts);
      setBrands(allBrands);
      setBestSellers(finalBestSellers);
      if (catsRes && Array.isArray(catsRes.data) && catsRes.data.length > 0) {
        const visibleRoots = catsRes.data.filter((c) => c.isVisible !== false);
        if (visibleRoots.length > 0) setCategoriesTree(visibleRoots);
      }
      if (!silent) {
        setIsLoading(false);
      }
    };

  useEffect(() => {
    fetchData(false);
  }, []);

  useStorefrontRevalidate({
    enabled: true,
    cooldownMs: 8000,
    realtimeDomains: ['PRODUCTS', 'CATEGORIES', 'BRANDS', 'INVENTORY', 'PROMOTIONS'],
    onRevalidate: () => fetchData(true),
  });

  const [currentBannerSlide, setCurrentBannerSlide] = useState(0);
  const [isBannerHovered, setIsBannerHovered] = useState(false);
  const [isBannerFocused, setIsBannerFocused] = useState(false);

  const isBannerAutoPaused =
    isBannerHovered || isBannerFocused || prefersReducedMotion;

  useEffect(() => {
    if (isBannerAutoPaused || banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentBannerSlide(prev => (prev + 1) % banners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isBannerAutoPaused, banners.length]);

  const handlePrevBanner = () => {
    if (banners.length === 0) return;
    setCurrentBannerSlide(prev => (prev === 0 ? banners.length - 1 : prev - 1));
  };

  const handleNextBanner = () => {
    if (banners.length === 0) return;
    setCurrentBannerSlide(prev => (prev + 1) % banners.length);
  };

  const bestSellerIds = useMemo(
    () => new Set(bestSellers.map((b) => b.productId)),
    [bestSellers]
  );

  const handleToggleBrand = (brandName: string) => {
    setSelectedBrands((prev) => {
      const exists = prev.some((b) => b.toLowerCase() === brandName.toLowerCase());
      return exists
        ? prev.filter((b) => b.toLowerCase() !== brandName.toLowerCase())
        : [...prev, brandName];
    });
  };

  const selectedBrandSet = useMemo(
    () => new Set(selectedBrands.map((b) => b.toLowerCase())),
    [selectedBrands]
  );

  const filteredProducts = useMemo(() => {
    if (selectedBrandSet.size === 0) return products;
    return products.filter((p) => selectedBrandSet.has(p.brandName.toLowerCase()));
  }, [products, selectedBrandSet]);

  const filteredBestSellers = useMemo(() => {
    if (selectedBrandSet.size === 0) return bestSellers;
    return bestSellers.filter((p) => selectedBrandSet.has(p.brandName.toLowerCase()));
  }, [bestSellers, selectedBrandSet]);

  const flashSaleProducts = useMemo(
    () => filteredProducts.filter((p) => p.isFlashSale),
    [filteredProducts]
  );

  const categoryData = useMemo(() => {
    const visibleRoots = categoriesTree.filter((c) => c.isVisible !== false);

    const bucketed = visibleRoots.map((cat) => {
      const branchIds = collectCategoryTreeIds(cat);
      const ranked = rankHotProducts(
        filteredProducts.filter((p) => productMatchesCategoryBranch(p, cat.categoryId, branchIds)),
        bestSellerIds
      );

      return {
        category: cat,
        legacyKey: resolveLegacyCategoryKey(cat),
        targetUrl: getRootCategoryPath(cat),
        ranked,
      };
    });

    const phoneBucket = bucketed.find((b) => b.legacyKey === 'phone');
    const laptopBucket = bucketed.find((b) => b.legacyKey === 'laptop');
    const tabletBucket = bucketed.find((b) => b.legacyKey === 'tablet');
    const accessoryBucket = bucketed.find((b) => b.legacyKey === 'accessory');
    const extraBuckets = bucketed.filter(
      (b) => !b.legacyKey && b.ranked.length > 0
    );

    return {
      phoneBucket,
      laptopBucket,
      tabletBucket,
      accessoryBucket,
      extraBuckets,
    };
  }, [categoriesTree, filteredProducts, bestSellerIds]);

  return (
    <div className="space-y-8 sm:space-y-10 pb-16">
      <h1 className="sr-only">TECHORA — Hệ thống bán lẻ điện thoại &amp; công nghệ chính hãng</h1>
      
      {/* Hero Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div 
          className="relative rounded-2xl overflow-hidden group select-none bg-[#991B1B] ring-1 ring-amber-300/45 shadow-md"
          onMouseEnter={() => setIsBannerHovered(true)}
          onMouseLeave={() => setIsBannerHovered(false)}
          onFocus={() => setIsBannerFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsBannerFocused(false);
            }
          }}
        >
          <div 
            className="flex transition-transform duration-700 ease-in-out"
            style={{ transform: `translateX(-${currentBannerSlide * 100}%)` }}
          >
            {banners.map((banner, bannerIdx) => {
              const Icon = banner.icon;
              const resolvedBannerSrc = bannerIdx % 2 === 0 ? '/banners/banner1.jpg' : '/banners/banner2.jpg';
              return (
                <div
                  key={banner.id}
                  className="w-full flex-shrink-0 flex flex-col overflow-hidden bg-[#991B1B]"
                >
                  {/* Ảnh Banner giữ nguyên tỉ lệ 100%, không bị zoom/cắt viền */}
                  <Link
                    to={banner.targetUrl}
                    aria-label={banner.title}
                    className="block relative w-full bg-[#991B1B] overflow-hidden cursor-pointer"
                  >
                    <img
                      key={`${banner.id}-${currentBannerSlide === bannerIdx ? 'active' : 'idle'}`}
                      src={resolvedBannerSrc}
                      alt={banner.title}
                      width={1280}
                      height={463}
                      loading={bannerIdx === 0 ? 'eager' : 'lazy'}
                      decoding={bannerIdx === 0 ? 'sync' : 'async'}
                      className="w-full h-auto block select-none"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (banner.fallbackUrl && !img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = '1';
                          img.src = banner.fallbackUrl;
                        }
                      }}
                    />
                  </Link>

                  <div className="px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4 bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#B91C1C] border-t border-white/15">
                    <div className="flex items-center gap-2.5 sm:gap-3 text-white flex-1 min-w-0 w-full md:w-auto">
                      {isNoel ? (
                        <NoelPineTreeSvg className="w-9 h-9 shrink-0" />
                      ) : (
                        <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 animate-pulse motion-reduce:animate-none ${
                          banner.type === 'FLASH_SALE'
                            ? 'bg-amber-400 text-[#0b1222]'
                            : 'bg-[#FFFBEB] text-[#991B1B]'
                        }`}>
                          <Icon size={18} className={banner.type === 'FLASH_SALE' ? 'fill-[#0b1222]' : ''} />
                        </span>
                      )}

                      <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                        <span className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide px-3 py-1 rounded-md shrink-0 flex items-center gap-1.5 ${
                          banner.type === 'FLASH_SALE'
                            ? 'bg-amber-400 text-[#0b1222]'
                            : 'bg-[#FFFBEB] text-[#991B1B]'
                        }`}>
                          <span className="w-1.5 h-1.5 rounded-full animate-ping motion-reduce:animate-none bg-red-600" />
                          {banner.bottomBadge}
                        </span>
                        <span className="text-sm sm:text-base font-bold uppercase tracking-wide text-white truncate">
                          {banner.bottomText}
                        </span>
                      </div>
                    </div>

                    <div className="hidden lg:flex items-center gap-2 px-3 shrink-0">
                      {banners.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setCurrentBannerSlide(idx);
                          }}
                          aria-label={`Chuyển tới ảnh trình chiếu ${idx + 1}`}
                          className={`relative h-2 rounded-full overflow-hidden transition-all duration-200 cursor-pointer ${
                            currentBannerSlide === idx 
                              ? 'w-9 bg-white/30' 
                              : 'w-2 bg-white/45 hover:bg-white/85'
                          }`}
                        >
                          {currentBannerSlide === idx && (
                            <span
                              key={`dot-progress-${currentBannerSlide}`}
                              style={{ animationPlayState: isBannerAutoPaused ? 'paused' : 'running' }}
                              className="ng-hero-progress absolute inset-0 bg-amber-400 rounded-full"
                            />
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="shrink-0 w-full md:w-auto">
                      <Link
                        to={banner.targetUrl}
                        viewTransition
                        className={`ng-sheen-cta ng-tactile inline-flex items-center justify-center gap-1.5 w-full md:w-auto px-5 py-2.5 rounded-lg font-extrabold text-sm sm:text-base uppercase tracking-wide transition-colors cursor-pointer ${
                          banner.type === 'FLASH_SALE'
                            ? 'bg-amber-400 hover:bg-amber-300 text-[#0b1222]'
                            : 'bg-[#FFFBEB] hover:bg-white text-[#991B1B]'
                        }`}
                      >
                        <Icon size={17} className={banner.type === 'FLASH_SALE' ? 'fill-[#0b1222]' : ''} />
                        <span>{banner.ctaText}</span>
                        <ChevronRight size={17} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handlePrevBanner();
            }}
            aria-label="Ảnh trước"
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 z-20 cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleNextBanner();
            }}
            aria-label="Ảnh tiếp theo"
            className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 z-20 cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>

          <div className="lg:hidden absolute top-3 right-3 sm:top-4 sm:right-5 z-20 flex items-center gap-1.5 bg-black/60 px-2.5 py-1.5 rounded-full border border-white/15">
            {banners.map((_, idx) => (
              <button
                key={idx}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCurrentBannerSlide(idx);
                }}
                aria-label={`Chuyển tới ảnh trình chiếu ${idx + 1}`}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                  currentBannerSlide === idx 
                    ? 'w-5 bg-white' 
                    : 'w-2 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </div>
      </section>



      {/* 2. THƯƠNG HIỆU NỔI BẬT (NGAY DƯỚI BANNER) */}
      <BrandsSection
        brands={brands}
        selectedBrands={selectedBrands}
        onToggleBrand={handleToggleBrand}
        onClearBrands={() => setSelectedBrands([])}
      />

      {/* 3. FLASH SALE */}
      <FlashSaleSection
        products={flashSaleProducts}
        endAt={flashSaleEndAt}
        prefersReducedMotion={prefersReducedMotion}
      />

      {isLoading ? (
        <div className="space-y-10">
          {[1, 2].map((idx) => (
            <section key={idx} className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="h-6 w-48 ng-shimmer rounded mb-4" />
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <>
          {/* 4. ĐIỆN THOẠI NỔI BẬT */}
          {categoryData.phoneBucket && (
            <FeaturedPhonesSection
              phones={categoryData.phoneBucket.ranked}
              targetUrl={categoryData.phoneBucket.targetUrl}
            />
          )}

          {/* 5. LAPTOP & MÁY TÍNH BẢNG */}
          {categoryData.laptopBucket && (
            <LaptopSection
              laptops={categoryData.laptopBucket.ranked}
              targetUrl={categoryData.laptopBucket.targetUrl}
            />
          )}

          {categoryData.tabletBucket && (
            <TabletSection
              tablets={categoryData.tabletBucket.ranked}
              targetUrl={categoryData.tabletBucket.targetUrl}
            />
          )}

          {/* 6. PHỤ KIỆN CÔNG NGHỆ & DANH MỤC KHÁC */}
          {categoryData.accessoryBucket && (
            <AccessoriesSection
              accessories={categoryData.accessoryBucket.ranked}
              accessoryCategory={categoryData.accessoryBucket.category}
              targetUrl={categoryData.accessoryBucket.targetUrl}
            />
          )}

          {categoryData.extraBuckets.map((extra) => (
            <ExtraCategorySection
              key={extra.category.categoryId}
              title={extra.category.name}
              targetUrl={extra.targetUrl}
              products={extra.ranked}
            />
          ))}

          {/* 7. SẢN PHẨM MỚI & BÁN CHẠY */}
          <NewAndBestSellerSection
            products={filteredProducts}
            bestSellers={filteredBestSellers}
          />

          {filteredProducts.length === 0 && selectedBrands.length > 0 && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="py-12 bg-surface-soft rounded-xl border border-hairline-soft text-center px-4">
                <p className="text-ink-deep font-bold text-base">
                  Không có sản phẩm nào thuộc thương hiệu {selectedBrands.join(', ')}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedBrands([])}
                  className="mt-3 px-4 py-2 rounded-lg text-xs font-bold bg-primary text-on-primary hover:bg-primary-deep transition-colors cursor-pointer"
                >
                  Xem tất cả thương hiệu
                </button>
              </div>
            </section>
          )}
        </>
      )}

    </div>
  );
};
