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
import { useStorefrontRevalidate } from '../hooks/useStorefrontRevalidate';
import {
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';

interface HeroBannerSlide {
  id: number;
  title: string;
  minioUrl: string;
  fallbackUrl: string;
  imageClass: string;
  targetUrl: string;
  type: 'FLASH_SALE' | 'LAPTOP_PC' | string;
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
    minioUrl: '/banners/banner1.jpg',
    fallbackUrl: '/banners/banner1.png',
    imageClass: 'object-[center_70%]',
    targetUrl: '/products?sale=true',
    type: 'FLASH_SALE',
  },
  {
    id: 2,
    title: 'Laptop hiệu năng cao',
    minioUrl: '/banners/banner2.jpg',
    fallbackUrl: '/banners/banner2.png',
    imageClass: 'object-[58%_center]',
    targetUrl: '/products?category=laptop',
    type: 'LAPTOP_PC',
  },
  {
    id: 3,
    title: 'Điện thoại & Phụ kiện TECHORA',
    minioUrl: '/banners/banner3.jpg',
    fallbackUrl: '/banners/banner3.png',
    imageClass: 'object-[center_47%]',
    targetUrl: '/products?category=phone',
    type: 'PHONE_ACCESSORY',
  },
];

export const HomePage: React.FC = () => {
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
          return {
            id: Number(b.id) || idx + 1,
            title: b.title || fallback.title,
            minioUrl: fallback.minioUrl,
            fallbackUrl: fallback.fallbackUrl,
            imageClass: fallback.imageClass,
            targetUrl: b.targetUrl || fallback.targetUrl,
            type: bannerType,
          };
        });
        // Bổ sung slide mặc định còn thiếu nếu backend chưa cập nhật đủ danh sách banner mới
        const existingTypes = new Set(mappedBanners.map((b) => b.type));
        const mergedBanners = [
          ...mappedBanners,
          ...HERO_BANNERS.filter((hb) => !existingTypes.has(hb.type)),
        ];
        setBanners(mergedBanners);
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
          className="relative rounded-2xl overflow-hidden group select-none ring-1 ring-amber-300/45 shadow-md"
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
            {banners.map((banner, bannerIdx) => (
              <div
                key={banner.id}
                className="relative w-full aspect-[2/1] flex-shrink-0 overflow-hidden"
              >
                <Link
                  to={banner.targetUrl}
                  aria-label={banner.title}
                  className="block w-full h-full cursor-pointer"
                >
                  <img
                    key={banner.id}
                    src={banner.minioUrl}
                    alt={banner.title}
                    loading="eager"
                    decoding={bannerIdx === 0 ? 'sync' : 'async'}
                    className={`w-full h-full object-cover block select-none ${banner.imageClass}`}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (banner.fallbackUrl && !img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = banner.fallbackUrl;
                      }
                    }}
                  />
                </Link>

                <div className="absolute z-10 right-[102px] sm:right-auto sm:left-[73%] sm:-translate-x-1/2 bottom-[2.5%] sm:bottom-[4%]">
                  <Link
                    to={banner.targetUrl}
                    viewTransition
                    aria-label={`Mua ngay - ${banner.title}`}
                    className="ng-sheen-cta ng-tactile inline-flex items-center justify-center gap-1.5 sm:gap-2.5 px-3.5 py-1 sm:px-7 sm:py-2.5 lg:px-8 lg:py-3 rounded-full bg-gradient-to-b from-[#FFF59D] via-[#FFD600] to-[#FF9800] hover:from-[#FFF9C4] hover:via-[#FFE033] hover:to-[#FFA726] text-[#5C0A0A] font-black text-[10px] sm:text-sm lg:text-base uppercase tracking-wider border-2 border-[#FFFDE7] shadow-[0_4px_0_#9A3412,0_12px_28px_rgba(0,0,0,0.85),0_0_26px_rgba(255,214,0,0.65)] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.04] cursor-pointer whitespace-nowrap"
                  >
                    <span>Mua ngay</span>
                    <span className="inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 rounded-full bg-[#B91C1C] text-white shadow-sm">
                      <ChevronRight size={14} strokeWidth={3} className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                    </span>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handlePrevBanner();
            }}
            aria-label="Ảnh trước"
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 z-20 cursor-pointer"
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
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 z-20 cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>

          <div className="absolute bottom-2.5 right-3 sm:bottom-4 sm:right-4 z-20 flex items-center gap-1.5 bg-black/50 backdrop-blur-sm px-2.5 py-1.5 rounded-full border border-white/15">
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
                    ? 'w-7 sm:w-8 bg-white/35' 
                    : 'w-2 bg-white/55 hover:bg-white/90'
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
              category={categoryData.phoneBucket.category}
            />
          )}

          {/* 5. LAPTOP & MÁY TÍNH BẢNG */}
          {categoryData.laptopBucket && (
            <LaptopSection
              laptops={categoryData.laptopBucket.ranked}
              targetUrl={categoryData.laptopBucket.targetUrl}
              category={categoryData.laptopBucket.category}
            />
          )}

          {categoryData.tabletBucket && (
            <TabletSection
              tablets={categoryData.tabletBucket.ranked}
              targetUrl={categoryData.tabletBucket.targetUrl}
              category={categoryData.tabletBucket.category}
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
              category={extra.category}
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
