import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flame,
  ChevronRight,
  ChevronDown,
  LayoutGrid,
  Tag,
  Gift,
  HelpCircle,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { categoryService, CategoryItem } from '../../services/categoryService';
import { promotionService, ActivePromotion, ValidVoucherItem, selectTopBestVouchers } from '../../services/promotionService';
import { formatVND } from '../common/PriceDisplay';
import { VoucherCard } from '../common/VoucherCard';
import { useToastStore } from '../../stores/toastStore';
import { Product, Brand } from '../../types/product';
import { resolveBrandLogo } from '../../utils/brandUtils';
import {
  DEFAULT_ROOT_CATEGORIES,
  resolveLegacyCategoryKey,
  getRootCategoryPath,
  collectCategoryTreeIds,
  getCategoryIcon,
  getCategoryPriceRanges,
  buildPriceRangesFromProducts,
  productMatchesCategoryBranch,
  rankHotProducts,
} from '../../utils/categoryUtils';

export const CategoryMegaMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<number | 'sale'>(DEFAULT_ROOT_CATEGORIES[0].categoryId);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [bestSellerIds, setBestSellerIds] = useState<Set<number>>(new Set());
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categoriesTree, setCategoriesTree] = useState<CategoryItem[]>(DEFAULT_ROOT_CATEGORIES);
  const [activePromotions, setActivePromotions] = useState<ActivePromotion[]>([]);
  const [validVouchers, setValidVouchers] = useState<ValidVoucherItem[]>([]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const mountedRef = useRef(true);
  const hasLoadedMenuRef = useRef(false);
  const isFetchingMenuRef = useRef(false);
  const [panelGeometry, setPanelGeometry] = useState<{ width: number; left: number }>({
    width: 940,
    left: 0,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Tự căn chỉnh độ rộng và độ lệch ngang theo viewport để không bị tràn mép phải ở màn hình ~1024px
  useLayoutEffect(() => {
    if (!isOpen) return;
    const updateGeometry = () => {
      const vw = window.innerWidth;
      const margin = 16;
      const desiredWidth = vw >= 1024 ? 940 : 820;
      const width = Math.max(320, Math.min(desiredWidth, vw - margin * 2));
      const rect = menuRef.current?.getBoundingClientRect();
      let left = 0;
      if (rect) {
        const overflowRight = rect.left + width - (vw - margin);
        if (overflowRight > 0) {
          left = -Math.min(overflowRight, Math.max(0, rect.left - margin));
        }
      }
      setPanelGeometry({ width, left });
    };
    updateGeometry();
    window.addEventListener('resize', updateGeometry);
    return () => window.removeEventListener('resize', updateGeometry);
  }, [isOpen]);

  // Chỉ nạp dữ liệu khi mở bảng danh mục lần đầu, dùng mountedRef để tránh rớt dữ liệu khi hover nhanh
  useEffect(() => {
    if (!isOpen || hasLoadedMenuRef.current || isFetchingMenuRef.current) return;
    isFetchingMenuRef.current = true;

    const fetchMegaMenuData = async () => {
      try {
        const [allProds, allBrands, catsRes, promos, vouchers, topSellers] = await Promise.all([
          productService.getProducts().catch(() => []),
          productService.getBrands().catch(() => []),
          categoryService.getCategories(false).catch(() => ({ data: [] })),
          promotionService.getActivePromotions().catch(() => []),
          promotionService.getValidVouchers().catch(() => []),
          productService.getFeaturedProducts('BEST_SELLER', 24).catch(() => []),
        ]);

        if (!mountedRef.current) return;

        if (Array.isArray(allProds) && allProds.length > 0) {
          setProducts(allProds);
        }
        if (Array.isArray(topSellers) && topSellers.length > 0) {
          setBestSellerIds(new Set(topSellers.map((p) => p.productId)));
        }
        if (Array.isArray(allBrands) && allBrands.length > 0) {
          setBrands(allBrands);
        }
        if (catsRes && Array.isArray(catsRes.data) && catsRes.data.length > 0) {
          const visibleRoots = catsRes.data.filter((c) => c.isVisible !== false);
          if (visibleRoots.length > 0) {
            setCategoriesTree(visibleRoots);
            setActiveTab((prev) =>
              prev === 'sale' || visibleRoots.some((c) => c.categoryId === prev)
                ? prev
                : visibleRoots[0].categoryId
            );
          }
        }
        if (Array.isArray(promos) && promos.length > 0) {
          setActivePromotions(promos);
        }
        if (Array.isArray(vouchers) && vouchers.length > 0) {
          setValidVouchers(vouchers);
        }

        if (allProds.length > 0 || allBrands.length > 0) {
          hasLoadedMenuRef.current = true;
        }
      } catch (err) {
        console.warn('[CategoryMegaMenu] Tải dữ liệu danh mục thất bại:', err);
      } finally {
        isFetchingMenuRef.current = false;
      }
    };

    fetchMegaMenuData();
  }, [isOpen]);

  const handleNavigate = (path: string) => {
    setIsOpen(false);
    navigate(path);
  };

  const activeRootCat = useMemo(() => {
    if (activeTab === 'sale') return null;
    return categoriesTree.find((c) => c.categoryId === activeTab) || categoriesTree[0] || null;
  }, [activeTab, categoriesTree]);

  const hasBrandCategoryMapping = useMemo(
    () => brands.some((b) => Array.isArray(b.categoryIds) && b.categoryIds.length > 0),
    [brands]
  );

  const activeCategoryBrands = useMemo(() => {
    if (!activeRootCat) return [];
    const list = brands.filter(
      (b) => Array.isArray(b.categoryIds) && b.categoryIds.includes(activeRootCat.categoryId)
    );
    if (list.length > 0) return list;
    return hasBrandCategoryMapping ? [] : brands;
  }, [activeRootCat, brands, hasBrandCategoryMapping]);

  const activeBranchProducts = useMemo(() => {
    if (!activeRootCat) return [];
    const branchIds = collectCategoryTreeIds(activeRootCat);
    const matched = products.filter((p) =>
      productMatchesCategoryBranch(p, activeRootCat.categoryId, branchIds)
    );
    return rankHotProducts(matched, bestSellerIds);
  }, [activeRootCat, products, bestSellerIds]);

  const activePriceRanges = useMemo(() => {
    if (activeBranchProducts.length > 0) {
      return buildPriceRangesFromProducts(activeBranchProducts);
    }
    return getCategoryPriceRanges(activeRootCat);
  }, [activeBranchProducts, activeRootCat]);

  const topVouchers = useMemo(() => selectTopBestVouchers(validVouchers, 4), [validVouchers, isOpen]);

  const activeRootPath = activeRootCat ? getRootCategoryPath(activeRootCat) : '/products';
  const activeLegacyKey = activeRootCat ? resolveLegacyCategoryKey(activeRootCat) : null;

  return (
    <div
      className="relative hidden md:block"
      ref={menuRef}
      onMouseLeave={() => setIsOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && isOpen) {
          e.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={() => setIsOpen(!isOpen)}
        onMouseEnter={() => setIsOpen(true)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 border cursor-pointer ${
          isOpen
            ? 'bg-ink-deep text-canvas border-ink-deep'
            : 'bg-surface-soft hover:bg-hairline-soft/60 text-ink border-hairline-soft'
        }`}
      >
        <LayoutGrid size={15} className={isOpen ? 'text-canvas shrink-0' : 'text-primary shrink-0'} />
        <span>Danh mục</span>
        <ChevronDown size={13} className={`shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          style={{ left: `${panelGeometry.left}px`, width: `${panelGeometry.width}px` }}
          className="absolute top-full pt-2 z-50 ng-menu-enter"
        >
          <div className="bg-canvas border border-hairline-soft rounded-xl shadow-summary flex overflow-hidden w-full text-xs max-h-[min(560px,calc(100vh-110px))]">
            {/* Cột trái: Ngành hàng kinh doanh */}
            <div className="w-[232px] bg-page-bg border-r border-hairline-soft p-2.5 flex flex-col justify-between shrink-0 overflow-y-auto">
              <div className="space-y-0.5">
                <div className="px-3 pt-1 pb-2 text-[11px] font-semibold text-steel uppercase tracking-wider">
                  Ngành hàng kinh doanh
                </div>

                {categoriesTree.map((cat) => {
                  const Icon = getCategoryIcon(cat);
                  const isActive = activeTab !== 'sale' && activeRootCat?.categoryId === cat.categoryId;

                  return (
                    <button
                      key={cat.categoryId}
                      type="button"
                      onMouseEnter={() => setActiveTab(cat.categoryId)}
                      onFocus={() => setActiveTab(cat.categoryId)}
                      onClick={() => handleNavigate(getRootCategoryPath(cat))}
                      className={`group w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] border-l-[3px] transition-colors duration-150 text-left cursor-pointer ${
                        isActive
                          ? 'bg-primary/[0.07] border-l-primary text-primary font-semibold'
                          : 'border-l-transparent text-ink font-medium hover:bg-canvas hover:text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={16}
                          className={`shrink-0 transition-colors duration-150 ${
                            isActive ? 'text-primary' : 'text-steel group-hover:text-primary'
                          }`}
                        />
                        <span className="truncate">{cat.name}</span>
                      </div>

                      <ChevronRight
                        size={14}
                        className={`shrink-0 transition-colors duration-150 ${
                          isActive ? 'text-primary' : 'text-hairline group-hover:text-steel'
                        }`}
                      />
                    </button>
                  );
                })}

                <button
                  type="button"
                  onMouseEnter={() => setActiveTab('sale')}
                  onFocus={() => setActiveTab('sale')}
                  onClick={() => handleNavigate('/products?sale=true')}
                  className={`group w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] border-l-[3px] transition-colors duration-150 text-left cursor-pointer ${
                    activeTab === 'sale'
                      ? 'bg-primary/[0.07] border-l-primary text-primary font-semibold'
                      : 'border-l-transparent text-ink font-medium hover:bg-canvas hover:text-primary'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Flame
                      size={16}
                      className={`shrink-0 transition-colors duration-150 ${
                        activeTab === 'sale' ? 'text-primary' : 'text-primary/80 group-hover:text-primary'
                      }`}
                    />
                    <span className="truncate">Khuyến mãi Flash Sale</span>
                  </div>

                  <ChevronRight
                    size={14}
                    className={`shrink-0 transition-colors duration-150 ${
                      activeTab === 'sale' ? 'text-primary' : 'text-hairline group-hover:text-steel'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-2 mt-2 border-t border-hairline-soft">
                <button
                  type="button"
                  onClick={() => handleNavigate('/faq')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[12.5px] font-medium text-steel hover:text-ink-deep hover:bg-canvas transition-colors duration-150 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <HelpCircle size={15} className="text-primary shrink-0" />
                    <span>Hỏi đáp & Hỗ trợ</span>
                  </div>
                  <ChevronRight size={13} className="text-hairline shrink-0" />
                </button>
              </div>
            </div>

            {/* Khu vực nội dung chi tiết bên phải */}
            <div className="flex-1 p-5 lg:p-6 overflow-y-auto bg-canvas">
              {activeTab !== 'sale' && activeRootCat && (
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] gap-6 lg:gap-7 items-start">
                  {/* Khu vực giữa: Thương hiệu, Dòng sản phẩm & Mức giá */}
                  <div className="space-y-5 min-w-0">
                    {activeCategoryBrands.length > 0 && (
                      <div className="space-y-2.5">
                        <h4 className="font-semibold text-ink-deep text-xs uppercase tracking-wider border-b border-hairline-soft pb-2">
                          Thương hiệu {activeRootCat.name}
                        </h4>
                        <div className="grid grid-cols-2 gap-2">
                          {activeCategoryBrands.map((brand) => {
                            const logoSrc = resolveBrandLogo(brand.logoUrl, brand.name);
                            return (
                              <button
                                key={brand.brandId}
                                type="button"
                                onClick={() =>
                                  handleNavigate(`${activeRootPath}&brand=${encodeURIComponent(brand.name)}`)
                                }
                                className="h-9 px-2.5 rounded-md border border-hairline-soft bg-canvas hover:border-primary/50 hover:bg-page-bg text-[12px] font-medium text-ink hover:text-primary transition-colors duration-150 flex items-center gap-2 text-left truncate cursor-pointer"
                              >
                                {logoSrc && (
                                  <span className="w-6 h-6 rounded-sm brand-logo-plate flex items-center justify-center p-0.5 shrink-0">
                                    <img
                                      src={logoSrc}
                                      alt={brand.name}
                                      className="max-w-full max-h-full object-contain"
                                      onError={(e) => {
                                        (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                                      }}
                                    />
                                  </span>
                                )}
                                <span className="truncate">{brand.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {activeRootCat.children && activeRootCat.children.length > 0 && (
                      <div className="space-y-2.5">
                        <h5 className="font-semibold text-ink-deep text-xs uppercase tracking-wider border-b border-hairline-soft pb-2">
                          Dòng sản phẩm
                        </h5>
                        <div className="flex flex-wrap gap-1.5">
                          {activeRootCat.children.map((sub) => (
                            <button
                              key={sub.categoryId}
                              type="button"
                              onClick={() =>
                                handleNavigate(
                                  activeLegacyKey
                                    ? `/products?category=${activeLegacyKey}&categoryId=${sub.categoryId}`
                                    : `/products?categoryId=${sub.categoryId}`
                                )
                              }
                              className="px-2.5 py-1 rounded border border-hairline-soft bg-page-bg text-charcoal hover:text-primary hover:border-primary/50 hover:bg-canvas text-[12px] font-medium transition-colors duration-150 cursor-pointer"
                            >
                              {sub.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <h5 className="font-semibold text-ink-deep text-xs uppercase tracking-wider border-b border-hairline-soft pb-2">
                        Mức giá {activeRootCat.name}
                      </h5>
                      <div className="grid grid-cols-2 gap-1">
                        {activePriceRanges.map((price) => (
                          <button
                            key={price.label}
                            type="button"
                            onClick={() =>
                              handleNavigate(`${activeRootPath}&minPrice=${price.min}&maxPrice=${price.max}`)
                            }
                            className="group px-2 py-1.5 rounded text-[12px] font-medium text-charcoal hover:text-primary hover:bg-page-bg transition-colors duration-150 flex items-center justify-between text-left cursor-pointer"
                          >
                            <span className="truncate">{price.label}</span>
                            <ChevronRight
                              size={12}
                              className="text-hairline opacity-0 group-hover:opacity-100 group-hover:text-primary shrink-0 transition-opacity duration-150"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Khu vực phải: Sản phẩm nổi bật theo nhánh danh mục & Xem tất cả */}
                  <div className="flex flex-col space-y-3 min-w-0">
                    <h4 className="font-semibold text-ink-deep text-xs uppercase tracking-wider border-b border-hairline-soft pb-2">
                      {activeRootCat.name} nổi bật
                    </h4>

                    <div className="divide-y divide-hairline-soft/70">
                      {activeBranchProducts.length > 0 ? (
                        activeBranchProducts.slice(0, 6).map((item) => {
                          const firstVariant = item.variants?.[0];
                          const salePrice =
                            firstVariant?.salePrice || firstVariant?.price || firstVariant?.listPrice || 0;
                          const listPrice =
                            firstVariant?.listPrice || firstVariant?.compareAtPrice || 0;
                          const hasDiscount = listPrice > salePrice && salePrice > 0;
                          const thumbSrc = item.thumbnail || firstVariant?.imageUrl || '';

                          return (
                            <button
                              key={item.productId}
                              type="button"
                              onClick={() => handleNavigate(`/product/${item.productId}`)}
                              className="group w-full flex items-center gap-3 py-2 px-2 rounded-md hover:bg-page-bg text-left transition-colors duration-150 cursor-pointer"
                            >
                              {thumbSrc && (
                                <span className="w-11 h-11 rounded product-image-stage border border-hairline-soft/70 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                  <img
                                    src={thumbSrc}
                                    alt={item.name}
                                    loading="lazy"
                                    className="w-full h-full object-contain"
                                    onError={(e) => {
                                      (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                                    }}
                                  />
                                </span>
                              )}

                              <div className="flex-1 min-w-0">
                                <div className="text-[12.5px] font-medium text-ink group-hover:text-primary truncate transition-colors duration-150">
                                  {item.name}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                  {salePrice > 0 && (
                                    <span className="text-[12.5px] font-bold text-primary tabular-nums">
                                      {formatVND(salePrice)}
                                    </span>
                                  )}
                                  {hasDiscount && (
                                    <span className="text-[11px] text-steel line-through tabular-nums">
                                      {formatVND(listPrice)}
                                    </span>
                                  )}
                                  {item.isFlashSale && (
                                    <span className="text-[10px] font-semibold text-primary bg-primary/[0.08] border border-primary/20 px-1.5 py-0.5 rounded leading-none">
                                      Flash Sale
                                    </span>
                                  )}
                                </div>
                              </div>

                              <ChevronRight
                                size={14}
                                className="text-hairline group-hover:text-primary shrink-0 transition-colors duration-150"
                              />
                            </button>
                          );
                        })
                      ) : (
                        <div className="p-4 rounded-lg bg-page-bg text-steel text-center text-xs">
                          Chưa có sản phẩm nổi bật trong danh mục này
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleNavigate(activeRootPath)}
                      className="w-full py-2.5 px-4 bg-primary hover:bg-primary-deep text-on-primary text-xs font-semibold rounded-md text-center transition-colors duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Xem tất cả {activeRootCat.name}</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Tab khuyến mãi Flash Sale */}
              {activeTab === 'sale' && (
                <div className="grid grid-cols-[minmax(0,0.92fr)_minmax(0,1.22fr)_minmax(0,1fr)] gap-4 items-start">
                  <div className="space-y-2.5 min-w-0">
                    <h4 className="font-semibold text-ink-deep text-xs uppercase tracking-wider flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                      <Flame size={14} className="text-primary" />
                      <span>Chiến dịch Flash Sale</span>
                    </h4>
                    <div className="space-y-2">
                      {activePromotions.length > 0 ? (
                        activePromotions.map((sale) => (
                          <div
                            key={sale.promotionId}
                            className="w-full text-left p-2.5 rounded-lg bg-primary/[0.05] border border-primary/20 select-none"
                          >
                            <div className="font-semibold text-primary text-[12px] flex items-center justify-between gap-2">
                              <span className="truncate">{sale.name}</span>
                              <span className="text-[10px] bg-primary text-on-primary px-1.5 py-0.5 rounded font-medium shrink-0">
                                Đang diễn ra
                              </span>
                            </div>
                            {sale.description && (
                              <div className="text-[11px] text-steel mt-1 line-clamp-2">{sale.description}</div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="p-3 rounded-lg bg-page-bg text-steel text-center text-[11px]">
                          Hiện chưa có chiến dịch Flash Sale nào đang diễn ra
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5 min-w-0">
                    <h4 className="font-semibold text-ink-deep text-xs uppercase tracking-wider flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                      <Tag size={14} className="text-primary shrink-0" />
                      <span className="truncate">Mã giảm giá hôm nay</span>
                    </h4>
                    <div className="space-y-2">
                      {topVouchers.length > 0 ? (
                        topVouchers.map((vc) => (
                          <VoucherCard
                            key={vc.voucherId}
                            voucher={vc}
                            variant="mini"
                            onCopyCode={(copiedCode) =>
                              useToastStore
                                .getState()
                                .showToast(`Đã sao chép mã ${copiedCode}`, 'success', 2000)
                            }
                          />
                        ))
                      ) : (
                        <div className="p-3 rounded-lg bg-page-bg text-steel text-center text-[11px]">
                          Tạm thời chưa có mã giảm giá mới
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5 min-w-0">
                    <h4 className="font-semibold text-ink-deep text-xs uppercase tracking-wider flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                      <Gift size={14} className="text-primary shrink-0" />
                      <span className="truncate">Chính sách & Đặc quyền</span>
                    </h4>
                    <div className="space-y-1.5 text-[11px] text-charcoal">
                      <div className="p-2 rounded-lg bg-page-bg border border-hairline-soft/80 space-y-0.5">
                        <strong className="text-ink-deep block">Bảo hành 1 đổi 1 trong 7 ngày</strong>
                        <p className="text-[11px] text-steel">Nếu phát sinh lỗi phần cứng từ nhà sản xuất.</p>
                      </div>
                      <div className="p-2 rounded-lg bg-page-bg border border-hairline-soft/80 space-y-0.5">
                        <strong className="text-ink-deep block">Trả góp 0% lãi suất</strong>
                        <p className="text-[11px] text-steel">Hỗ trợ qua thẻ tín dụng hơn 25 ngân hàng liên kết.</p>
                      </div>
                      <div className="p-2 rounded-lg bg-page-bg border border-hairline-soft/80 space-y-0.5">
                        <strong className="text-ink-deep block">Giao hàng hỏa tốc trong 2 giờ</strong>
                        <p className="text-[11px] text-steel">Nội thành Hà Nội & TP. Hồ Chí Minh.</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleNavigate('/products?sale=true')}
                      className="w-full py-2.5 bg-primary hover:bg-primary-deep text-on-primary text-xs font-semibold rounded-md text-center transition-colors duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Xem tất cả sản phẩm Flash Sale</span>
                      <ChevronRight size={14} />
                    </button>

                    <div className="w-full py-1.5 px-2 bg-page-bg border border-hairline-soft text-steel text-[11px] font-medium rounded-md text-center select-none">
                      Ưu đãi Flash Sale tự động áp dụng khi thanh toán
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
