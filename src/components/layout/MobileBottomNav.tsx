import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  LayoutGrid,
  ShoppingBag,
  Package,
  User,
  Flame,
  X,
  ChevronRight,
  Layers,
  Sparkles,
  Tag,
  Gift,
  HelpCircle,
  LogOut,
} from 'lucide-react';
import { useCartStore } from '../../stores/cartStore';
import { useAuthStore } from '../../stores/authStore';
import { useToastStore } from '../../stores/toastStore';
import { getRoleLabel, getRoleBadgeClass } from '../../utils/vietnameseLabels';
import { AccessibleModal } from '../common/AccessibleModal';
import { formatVND } from '../common/PriceDisplay';
import { VoucherCard } from '../common/VoucherCard';
import { categoryService, CategoryItem } from '../../services/categoryService';
import { productService } from '../../services/productService';
import {
  promotionService,
  ActivePromotion,
  ValidVoucherItem,
  selectTopBestVouchers,
} from '../../services/promotionService';
import { Product, Brand } from '../../types/product';
import { resolveBrandLogo } from '../../utils/brandUtils';
import {
  DEFAULT_ROOT_CATEGORIES,
  getRootCategoryPath,
  resolveLegacyCategoryKey,
  collectCategoryTreeIds,
  getCategoryIcon,
  getCategoryPriceRanges,
  productMatchesCategoryBranch,
  rankHotProducts,
} from '../../utils/categoryUtils';

const getVisibleSubcategories = (children?: CategoryItem[]): CategoryItem[] => {
  if (!Array.isArray(children) || children.length === 0) return [];
  const result: CategoryItem[] = [];
  for (const child of children) {
    if (child.isVisible === false) continue;
    result.push(child);
    if (Array.isArray(child.children) && child.children.length > 0) {
      result.push(...getVisibleSubcategories(child.children));
    }
  }
  return result;
};

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const cartCount = useCartStore((state) => state.getTotalCount());
  const { user, isAuthenticated, logout } = useAuthStore();
  const showToast = useToastStore((state) => state.showToast);

  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  const [isAccountSheetOpen, setIsAccountSheetOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [activeTab, setActiveTab] = useState<number | 'sale'>(DEFAULT_ROOT_CATEGORIES[0].categoryId);
  const [categoriesTree, setCategoriesTree] = useState<CategoryItem[]>(DEFAULT_ROOT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>([]);
  const [bestSellerIds, setBestSellerIds] = useState<Set<number>>(new Set());
  const [brands, setBrands] = useState<Brand[]>([]);
  const [activePromotions, setActivePromotions] = useState<ActivePromotion[]>([]);
  const [validVouchers, setValidVouchers] = useState<ValidVoucherItem[]>([]);

  const hasLoadedSheetDataRef = useRef(false);
  const detailScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isCategorySheetOpen || hasLoadedSheetDataRef.current) return;
    hasLoadedSheetDataRef.current = true;
    let mounted = true;

    Promise.all([
      productService.getProducts().catch(() => [] as Product[]),
      productService.getBrands().catch(() => [] as Brand[]),
      categoryService.getCategories(false).catch(() => ({ data: [] as CategoryItem[] })),
      promotionService.getActivePromotions().catch(() => [] as ActivePromotion[]),
      promotionService.getValidVouchers().catch(() => [] as ValidVoucherItem[]),
      productService.getFeaturedProducts('BEST_SELLER', 24).catch(() => [] as Product[]),
    ])
      .then(([allProds, allBrands, catsRes, promos, vouchers, topSellers]) => {
        if (!mounted) return;
        if (Array.isArray(allProds) && allProds.length > 0) setProducts(allProds);
        if (Array.isArray(topSellers) && topSellers.length > 0) {
          setBestSellerIds(new Set(topSellers.map((p) => p.productId)));
        }
        if (Array.isArray(allBrands) && allBrands.length > 0) setBrands(allBrands);
        if (Array.isArray(catsRes?.data) && catsRes.data.length > 0) {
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
        if (Array.isArray(promos) && promos.length > 0) setActivePromotions(promos);
        if (Array.isArray(vouchers) && vouchers.length > 0) setValidVouchers(vouchers);
      })
      .catch(() => {
        hasLoadedSheetDataRef.current = false;
      });

    return () => {
      mounted = false;
    };
  }, [isCategorySheetOpen]);

  // Cuộn khung chi tiết về đầu mỗi khi chuyển tab ngành hàng
  useEffect(() => {
    if (detailScrollRef.current) {
      detailScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Khóa cuộn nền & hỗ trợ phím Escape khi menu con Mobile đang mở
  const isAnySheetOpen = isCategorySheetOpen || isAccountSheetOpen;
  useEffect(() => {
    if (!isAnySheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCategorySheetOpen(false);
        setIsAccountSheetOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAnySheetOpen]);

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

  const activeSubCategories = useMemo(
    () => (activeRootCat ? getVisibleSubcategories(activeRootCat.children) : []),
    [activeRootCat]
  );

  const activeBranchProducts = useMemo(() => {
    if (!activeRootCat) return [];
    const branchIds = collectCategoryTreeIds(activeRootCat);
    const matched = products.filter((p) =>
      productMatchesCategoryBranch(p, activeRootCat.categoryId, branchIds)
    );
    return rankHotProducts(matched, bestSellerIds);
  }, [activeRootCat, products, bestSellerIds]);

  const activePriceRanges = useMemo(
    () => getCategoryPriceRanges(activeRootCat),
    [activeRootCat]
  );

  const topVouchers = useMemo(
    () => selectTopBestVouchers(validVouchers, 5),
    [validVouchers, isCategorySheetOpen]
  );

  const activeRootPath = activeRootCat ? getRootCategoryPath(activeRootCat) : '/products';
  const activeLegacyKey = activeRootCat ? resolveLegacyCategoryKey(activeRootCat) : null;
  const ActiveRootIcon = activeRootCat ? getCategoryIcon(activeRootCat) : LayoutGrid;

  const navItems = [
    { to: '/', label: 'Trang chủ', icon: Home, exact: true },
    { to: '/products', label: 'Danh mục', icon: LayoutGrid, isCategoryTrigger: true },
    { to: '/cart', label: 'Giỏ hàng', icon: ShoppingBag, badge: cartCount, exact: true },
    { to: '/orders', label: 'Đơn hàng', icon: Package, exact: false },
    { to: '/account', label: 'Tài khoản', icon: User, isAccountTrigger: true },
  ];

  const isActive = (item: typeof navItems[0]) => {
    if (item.isCategoryTrigger) return isCategorySheetOpen || location.pathname.startsWith('/products');
    if (item.isAccountTrigger) {
      return (
        isAccountSheetOpen ||
        location.pathname.startsWith('/account') ||
        location.pathname.startsWith('/notifications') ||
        location.pathname.startsWith('/auth')
      );
    }
    if (item.exact) return location.pathname === item.to;
    if (item.to === '/orders') {
      return location.pathname.startsWith('/orders') || location.pathname.startsWith('/order-tracking');
    }
    return location.pathname.startsWith(item.to);
  };

  const handleNavigate = (path: string) => {
    setIsCategorySheetOpen(false);
    setIsAccountSheetOpen(false);
    navigate(path);
  };

  return (
    <>
      {/* Lớp phủ làm tối + làm mờ nền phía sau khi mở menu con Danh mục / Tài khoản */}
      {isAnySheetOpen && (
        <div
          aria-hidden="true"
          onClick={() => {
            setIsCategorySheetOpen(false);
            setIsAccountSheetOpen(false);
          }}
          className="md:hidden fixed inset-x-0 top-0 bottom-16 z-40 bg-slate-950/60 backdrop-blur-[2px] animate-in fade-in duration-150"
        />
      )}

      {/* Menu con Danh mục gắn liền phía trên thanh Bottom Nav */}
      {isCategorySheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-category-sheet-title"
          className="md:hidden fixed inset-x-0 bottom-16 z-40 h-[calc(100dvh-116px)] max-h-[640px] bg-canvas border-t border-hairline-soft rounded-t-2xl shadow-elevated flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-150"
        >
        {/* Drag Handle */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0 bg-canvas">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-hairline" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 pb-3 pt-1 border-b border-hairline-soft shrink-0 bg-canvas">
          <div className="flex items-center gap-2 min-w-0">
            <LayoutGrid size={18} className="text-primary shrink-0" />
            <h3 id="mobile-category-sheet-title" className="font-bold text-sm text-ink-deep truncate">
              Danh mục sản phẩm
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('/products')}
              className="min-h-[36px] px-3 py-1.5 rounded-full bg-surface-soft border border-hairline-soft text-xs font-semibold text-primary hover:bg-primary hover:text-on-primary active:scale-[0.98] transition"
            >
              Tất cả SP
            </button>
            <button
              type="button"
              onClick={() => setIsCategorySheetOpen(false)}
              aria-label="Đóng danh mục"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-steel hover:text-ink hover:bg-surface-soft active:scale-95 transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Thanh tab ngang trượt mượt cho màn hình điện thoại nhỏ (< 640px) - giữ đúng bảng màu & style tab của Desktop Mega Menu */}
        <div className="sm:hidden shrink-0 bg-surface-soft/60 border-b border-hairline-soft px-3 py-2 overflow-x-auto no-scrollbar snap-x">
          <div className="flex items-center gap-1.5 w-max">
            {categoriesTree.map((cat) => {
              const Icon = getCategoryIcon(cat);
              const isSelected = activeTab !== 'sale' && activeRootCat?.categoryId === cat.categoryId;

              return (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => setActiveTab(cat.categoryId)}
                  className={`snap-start min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap active:scale-[0.98] transition-all ${
                    isSelected
                      ? 'bg-canvas text-primary shadow-xs font-black border border-hairline-soft'
                      : 'text-charcoal hover:bg-canvas/70 hover:text-ink border border-transparent'
                  }`}
                >
                  <span
                    className={`p-1 rounded-lg shrink-0 ${
                      isSelected ? 'bg-primary/10 text-primary' : 'bg-surface-soft text-steel'
                    }`}
                  >
                    <Icon size={14} />
                  </span>
                  <span>{cat.name}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveTab('sale')}
              className={`snap-start min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap active:scale-[0.98] transition-all ${
                activeTab === 'sale'
                  ? 'bg-canvas text-primary shadow-xs font-black border border-hairline-soft'
                  : 'text-charcoal hover:bg-canvas/70 hover:text-ink border border-transparent'
              }`}
            >
              <span
                className={`p-1 rounded-lg shrink-0 ${
                  activeTab === 'sale' ? 'bg-primary/10 text-primary' : 'bg-surface-soft text-steel'
                }`}
              >
                <Flame size={14} />
              </span>
              <span>Khuyến mãi Flash Sale</span>
              <span className="w-2 h-2 rounded-full bg-critical shrink-0" />
            </button>
          </div>
        </div>

        {/* Body: 1 cột thoáng trên điện thoại (<640px), tự chuyển 2 cột Master-Detail trên màn hình ngang / tablet nhỏ (sm: 640px-767px) */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Cột trái chỉ hiện từ sm trở lên - đồng bộ 100% style với Desktop Mega Menu */}
          <div className="hidden sm:block sm:w-[168px] shrink-0 bg-surface-soft/60 border-r border-hairline-soft overflow-y-auto p-2.5 space-y-1">
            <div className="px-2.5 py-1 text-[10px] font-bold text-steel uppercase tracking-wider">
              Ngành hàng kinh doanh
            </div>
            {categoriesTree.map((cat) => {
              const Icon = getCategoryIcon(cat);
              const isSelected = activeTab !== 'sale' && activeRootCat?.categoryId === cat.categoryId;

              return (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => setActiveTab(cat.categoryId)}
                  className={`w-full min-h-[42px] px-2.5 py-2 rounded-xl font-bold flex items-center justify-between gap-2 text-left transition-all ${
                    isSelected
                      ? 'bg-canvas text-primary shadow-xs font-black border border-hairline-soft'
                      : 'text-charcoal hover:bg-canvas/70 hover:text-ink'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`p-1.5 rounded-lg shrink-0 ${
                        isSelected ? 'bg-primary/10 text-primary' : 'bg-surface-soft text-steel'
                      }`}
                    >
                      <Icon size={14} />
                    </span>
                    <span className="text-xs leading-tight truncate">{cat.name}</span>
                  </div>
                  <ChevronRight size={13} className={`shrink-0 ${isSelected ? 'text-primary' : 'text-hairline'}`} />
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveTab('sale')}
              className={`w-full min-h-[42px] px-2.5 py-2 rounded-xl font-bold flex items-center justify-between gap-2 text-left transition-all ${
                activeTab === 'sale'
                  ? 'bg-canvas text-primary shadow-xs font-black border border-hairline-soft'
                  : 'text-charcoal hover:bg-canvas/70 hover:text-ink'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`p-1.5 rounded-lg shrink-0 ${
                    activeTab === 'sale' ? 'bg-primary/10 text-primary' : 'bg-surface-soft text-steel'
                  }`}
                >
                  <Flame size={14} />
                </span>
                <span className="text-xs leading-tight truncate">Flash Sale</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="w-2 h-2 rounded-full bg-critical" />
                <ChevronRight size={13} className={activeTab === 'sale' ? 'text-primary' : 'text-hairline'} />
              </div>
            </button>
          </div>

          {/* Khung nội dung chi tiết - giữ đúng màu sắc & thiết kế của Desktop Mega Menu */}
          <div ref={detailScrollRef} className="flex-1 min-w-0 overflow-y-auto px-4 py-4 bg-canvas">
            {activeTab !== 'sale' && activeRootCat && (
              <div className="space-y-4 pb-2">
                {/* Thương hiệu */}
                {activeCategoryBrands.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-bold text-ink-deep text-xs uppercase tracking-wider flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                      <ActiveRootIcon size={14} className="text-primary shrink-0" />
                      <span className="truncate">Thương hiệu {activeRootCat.name}</span>
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {activeCategoryBrands.map((brand) => {
                        const logoSrc = resolveBrandLogo(brand.logoUrl, brand.name);
                        return (
                          <button
                            key={brand.brandId}
                            type="button"
                            onClick={() =>
                              handleNavigate(`${activeRootPath}&brand=${encodeURIComponent(brand.name)}`)
                            }
                            className="min-h-[42px] px-2.5 py-2 rounded-lg bg-surface-soft/60 hover:bg-surface-soft hover:text-primary active:scale-[0.98] text-xs font-medium text-ink text-left truncate transition flex items-center gap-2"
                          >
                            {logoSrc && (
                              <span className="w-5 h-5 rounded brand-logo-plate border border-hairline-soft/80 flex items-center justify-center p-0.5 shrink-0 shadow-xs">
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

                {/* Danh mục con */}
                {activeSubCategories.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="font-bold text-ink-deep text-[11px] uppercase tracking-wider flex items-center gap-1">
                      <Layers size={12} className="text-steel" />
                      <span>Danh mục con</span>
                    </h5>
                    <div className="flex flex-wrap gap-1.5">
                      {activeSubCategories.map((sub) => (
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
                          className="min-h-[38px] px-3 py-1.5 rounded-md bg-surface-soft text-charcoal hover:text-primary active:scale-[0.98] text-xs font-medium transition"
                        >
                          {sub.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mức giá */}
                <div className="pt-3 border-t border-hairline-soft space-y-2">
                  <h5 className="font-bold text-ink-deep text-[11px] uppercase tracking-wider">
                    Mức giá {activeRootCat.name}
                  </h5>
                  <div className="grid grid-cols-2 gap-1.5">
                    {activePriceRanges.map((price) => (
                      <button
                        key={price.label}
                        type="button"
                        onClick={() =>
                          handleNavigate(`${activeRootPath}&minPrice=${price.min}&maxPrice=${price.max}`)
                        }
                        className="min-h-[40px] px-2.5 py-2 rounded-lg text-xs text-steel hover:text-primary hover:bg-surface-soft/60 active:scale-[0.98] text-left truncate transition"
                      >
                        • {price.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sản phẩm nổi bật */}
                <div className="pt-3 border-t border-hairline-soft space-y-2">
                  <h4 className="font-semibold text-ink-deep text-xs flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                    <Sparkles size={14} className="text-attention shrink-0" />
                    <span className="truncate">{activeRootCat.name} nổi bật</span>
                  </h4>
                  <div className="space-y-1">
                    {activeBranchProducts.length > 0 ? (
                      activeBranchProducts.slice(0, 6).map((item) => (
                        <button
                          key={item.productId}
                          type="button"
                          onClick={() => handleNavigate(`/product/${item.productId}`)}
                          className="w-full min-h-[44px] flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-surface-soft active:scale-[0.99] text-left group transition"
                        >
                          <span className="text-xs font-medium text-ink group-hover:text-primary truncate pr-2">
                            {item.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.isFlashSale ? (
                              <span className="text-[10px] font-bold bg-amber-400 text-[#0b0f19] px-1.5 py-0.5 rounded">
                                Flash Sale
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold font-mono text-primary">
                                {formatVND(item.variants?.[0]?.salePrice || item.variants?.[0]?.listPrice || 0)}
                              </span>
                            )}
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="p-3 rounded-xl bg-surface-soft text-steel text-center text-[11px]">
                        Chưa có sản phẩm nổi bật trong danh mục này
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB KHUYẾN MÃI FLASH SALE */}
            {activeTab === 'sale' && (
              <div className="space-y-4 pb-2">
                {/* Chiến dịch Flash Sale nổi bật */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-ink-deep text-xs flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                    <Flame size={14} className="text-critical shrink-0" />
                    <span>Chiến dịch Flash Sale nổi bật</span>
                  </h4>
                  <div className="space-y-2">
                    {activePromotions.length > 0 ? (
                      activePromotions.map((sale) => (
                        <div
                          key={sale.promotionId}
                          className="w-full text-left p-2.5 rounded-xl bg-critical/5 border border-critical/20 select-none"
                        >
                          <div className="font-semibold text-critical text-xs flex items-center justify-between gap-2">
                            <span className="truncate">{sale.name}</span>
                            <span className="text-[9px] bg-critical text-canvas px-1.5 py-0.5 rounded font-semibold shrink-0">
                              Nổi bật
                            </span>
                          </div>
                          {sale.description && (
                            <div className="text-[11px] text-steel mt-0.5 line-clamp-2">
                              {sale.description}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-3 rounded-xl bg-surface-soft text-steel text-center text-[11px]">
                        Hiện chưa có chiến dịch Flash Sale nào đang diễn ra
                      </div>
                    )}
                  </div>
                </div>

                {/* Mã giảm giá hôm nay */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-ink-deep text-xs flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                    <Tag size={14} className="text-primary shrink-0" />
                    <span>Mã giảm giá hôm nay</span>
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
                      <div className="p-3 rounded-xl bg-surface-soft text-steel text-center text-[11px]">
                        Tạm thời chưa có mã giảm giá mới
                      </div>
                    )}
                  </div>
                </div>

                {/* Chính sách & Đặc quyền */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-ink-deep text-xs flex items-center gap-1.5 border-b border-hairline-soft pb-2">
                    <Gift size={14} className="text-success shrink-0" />
                    <span>Chính sách &amp; Đặc quyền</span>
                  </h4>
                  <div className="space-y-2 text-[11px] text-charcoal">
                    <div className="p-2.5 rounded-lg bg-surface-soft space-y-1">
                      <strong className="text-ink-deep block">Bảo hành 1 đổi 1 trong 7 ngày</strong>
                      <p className="text-[10px] text-steel">Nếu phát sinh lỗi phần cứng từ nhà sản xuất.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface-soft space-y-1">
                      <strong className="text-ink-deep block">Trả góp 0% lãi suất</strong>
                      <p className="text-[10px] text-steel">Hỗ trợ qua thẻ tín dụng hơn 25 ngân hàng liên kết.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface-soft space-y-1">
                      <strong className="text-ink-deep block">Giao hàng hỏa tốc trong 2 giờ</strong>
                      <p className="text-[10px] text-steel">Nội thành Hà Nội &amp; TP. Hồ Chí Minh.</p>
                    </div>
                  </div>
                </div>

                <div className="w-full py-1.5 px-2 bg-amber-400/15 border border-amber-400/40 text-ink-deep text-[10px] font-medium rounded-lg text-center select-none">
                  Ưu đãi Flash Sale tự động áp dụng khi thanh toán
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Thumb-Zone Action Footer: đúng màu Desktop (Hỏi đáp & Xem tất cả) */}
        <div className="shrink-0 px-4 py-2.5 border-t border-hairline-soft bg-canvas flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('/faq')}
            className="min-h-[42px] px-3 rounded-lg text-xs font-semibold text-steel hover:text-ink-deep hover:bg-surface-soft active:scale-[0.98] flex items-center justify-center gap-1.5 shrink-0 transition"
          >
            <HelpCircle size={15} className="text-primary" />
            <span>Hỏi đáp &amp; Hỗ trợ</span>
          </button>

          {activeTab === 'sale' ? (
            <button
              type="button"
              onClick={() => handleNavigate('/products?sale=true')}
              className="flex-1 min-h-[42px] px-4 rounded-lg bg-critical hover:bg-critical/90 active:scale-[0.99] text-canvas text-xs font-semibold transition flex items-center justify-center gap-1"
            >
              <span>Xem tất cả Flash Sale</span>
              <ChevronRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNavigate(activeRootPath)}
              className="flex-1 min-h-[42px] px-4 rounded-lg bg-ink-deep hover:bg-charcoal active:scale-[0.99] text-canvas text-xs font-bold transition flex items-center justify-center gap-1 truncate"
            >
              <span className="truncate">Xem tất cả {activeRootCat?.name || 'sản phẩm'} &rarr;</span>
            </button>
          )}
        </div>
        </div>
      )}

      {/* Menu con Tài khoản gắn liền phía trên tab Tài khoản ở Bottom Nav */}
      {isAccountSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-account-sheet-title"
          className="md:hidden fixed inset-x-0 sm:left-auto sm:right-3 sm:w-[320px] bottom-16 z-40 max-h-[calc(100dvh-116px)] bg-canvas border-t sm:border-x border-hairline-soft rounded-t-2xl shadow-elevated flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-150"
        >
          {/* Drag Handle */}
          <div className="pt-2 pb-0.5 flex justify-center shrink-0 bg-canvas">
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-hairline" />
          </div>

          {/* Nội dung menu tài khoản - đồng bộ 100% màu sắc & cấu trúc với Desktop Header */}
          <div className="flex-1 overflow-y-auto px-3 py-2">
            {isAuthenticated && user ? (
              <div className="space-y-1 text-xs">
                {/* 1 khối thông tin người dùng duy nhất kèm nút đóng */}
                <div className="px-3 py-2.5 border-b border-hairline-soft mb-1 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-surface-soft flex items-center justify-center text-ink font-bold text-xs shrink-0 mt-0.5">
                      {user.fullName.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div
                        id="mobile-account-sheet-title"
                        className="font-bold text-sm text-ink-deep line-clamp-1"
                      >
                        {user.fullName}
                      </div>
                      <div className="text-[11px] text-steel font-mono mt-0.5 truncate">
                        {user.phone || user.email}
                      </div>
                      <div
                        className={`mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getRoleBadgeClass(user.role)}`}
                      >
                        <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
                        <span>{getRoleLabel(user.role)}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAccountSheetOpen(false)}
                    aria-label="Đóng menu tài khoản"
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full text-steel hover:text-ink hover:bg-surface-soft active:scale-95 transition shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleNavigate('/account?tab=profile')}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep active:scale-[0.99] font-semibold transition flex items-center justify-between text-left"
                >
                  <span>Thông tin &amp; Sổ địa chỉ</span>
                  <ChevronRight size={15} className="text-steel shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('/orders')}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep active:scale-[0.99] font-semibold transition flex items-center justify-between text-left"
                >
                  <span>Đơn hàng của tôi</span>
                  <ChevronRight size={15} className="text-steel shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('/notifications')}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep active:scale-[0.99] font-semibold transition flex items-center justify-between text-left"
                >
                  <span>Thông báo của bạn</span>
                  <ChevronRight size={15} className="text-steel shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('/account?tab=support')}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep active:scale-[0.99] font-semibold transition flex items-center justify-between text-left"
                >
                  <span>Lịch sử hỗ trợ</span>
                  <ChevronRight size={15} className="text-steel shrink-0" />
                </button>

                {(user.role === 'STAFF' || user.role === 'ADMIN') && (
                  <div className="border-t border-hairline-soft pt-1 mt-1">
                    <button
                      type="button"
                      onClick={() => handleNavigate('/admin')}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-primary hover:bg-surface-soft active:scale-[0.99] font-bold transition flex items-center justify-between text-left"
                    >
                      <span>Vào Cổng Quản trị &rarr;</span>
                    </button>
                  </div>
                )}

                <div className="border-t border-hairline-soft pt-1 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountSheetOpen(false);
                      setShowLogoutModal(true);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-critical hover:bg-critical/10 active:scale-[0.99] font-bold transition flex items-center gap-2 text-left cursor-pointer"
                  >
                    <LogOut size={15} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-2.5 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-hairline-soft">
                  <h3 id="mobile-account-sheet-title" className="font-bold text-sm text-ink-deep">
                    Tài khoản
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsAccountSheetOpen(false)}
                    aria-label="Đóng menu tài khoản"
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full text-steel hover:text-ink hover:bg-surface-soft transition"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="text-steel text-xs leading-snug">
                  Đăng nhập để theo dõi đơn hàng và lưu ưu đãi mua sắm.
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigate('/auth?mode=login')}
                  className="block w-full min-h-[44px] py-2.5 text-center bg-primary hover:bg-primary-deep active:scale-[0.99] text-on-ink-button font-bold rounded-full text-xs transition"
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('/auth?mode=register')}
                  className="block w-full min-h-[44px] py-2.5 text-center bg-surface-soft hover:bg-hairline-soft active:scale-[0.99] text-ink font-bold rounded-full text-xs transition"
                >
                  Đăng ký thành viên
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hộp thoại xác nhận đăng xuất trên Mobile */}
      <AccessibleModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        labelledBy="mobile-logout-modal-title"
        backdropClassName="!z-[60] bg-slate-950/65 backdrop-blur-sm"
        className="max-w-sm w-full bg-canvas border border-hairline-soft rounded-2xl p-5 shadow-elevated space-y-4 text-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-hairline-soft">
          <h4 id="mobile-logout-modal-title" className="font-bold text-ink-deep text-sm flex items-center gap-2">
            <LogOut size={16} className="text-critical" />
            <span>Xác nhận đăng xuất</span>
          </h4>
          <button
            type="button"
            onClick={() => setShowLogoutModal(false)}
            aria-label="Đóng hộp thoại xác nhận đăng xuất"
            className="p-1 text-steel hover:text-ink rounded-lg hover:bg-surface-soft transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-charcoal text-xs leading-relaxed">
          Bạn có chắc chắn muốn đăng xuất khỏi tài khoản không?
        </p>

        <div className="flex gap-2.5 justify-end pt-2 border-t border-hairline-soft">
          <button
            type="button"
            onClick={() => setShowLogoutModal(false)}
            className="min-h-[40px] btn-ghost px-4 py-2 text-xs font-bold rounded-full"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLogoutModal(false);
              logout();
              showToast('Đã đăng xuất tài khoản thành công', 'info');
              navigate('/');
            }}
            className="min-h-[40px] bg-critical hover:bg-critical-strong text-canvas px-5 py-2 text-xs font-bold rounded-full shadow-xs transition-colors"
          >
            Đăng xuất
          </button>
        </div>
      </AccessibleModal>

      {/* Mobile Bottom Navigation Bar - luôn nằm trên (z-50) và gắn liền với menu con phía trên */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-canvas border-t border-hairline-soft z-50 px-3 flex items-center justify-around shadow-sticky">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);

          if (item.isCategoryTrigger) {
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  setIsAccountSheetOpen(false);
                  setIsCategorySheetOpen((prev) => !prev);
                }}
                aria-label="Mở danh mục sản phẩm"
                aria-haspopup="dialog"
                aria-expanded={isCategorySheetOpen}
                className={`flex flex-col items-center justify-center min-w-[54px] h-full transition-colors relative cursor-pointer ${
                  active ? 'text-primary font-bold' : 'text-steel hover:text-ink'
                }`}
              >
                {isCategorySheetOpen && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-2 h-[2.5px] rounded-b-full bg-primary"
                  />
                )}
                <div className="relative">
                  <Icon size={20} className={active ? 'text-primary' : 'text-steel'} />
                </div>
                <span className="text-xs mt-1 font-semibold">{item.label}</span>
              </button>
            );
          }

          if (item.isAccountTrigger) {
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => {
                  setIsCategorySheetOpen(false);
                  setIsAccountSheetOpen((prev) => !prev);
                }}
                aria-label="Mở menu tài khoản"
                aria-haspopup="dialog"
                aria-expanded={isAccountSheetOpen}
                className={`flex flex-col items-center justify-center min-w-[54px] h-full transition-colors relative cursor-pointer ${
                  active ? 'text-primary font-bold' : 'text-steel hover:text-ink'
                }`}
              >
                {isAccountSheetOpen && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-2 h-[2.5px] rounded-b-full bg-primary"
                  />
                )}
                <div className="relative">
                  <Icon size={20} className={active ? 'text-primary' : 'text-steel'} />
                </div>
                <span className="text-xs mt-1 font-semibold">{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => {
                setIsCategorySheetOpen(false);
                setIsAccountSheetOpen(false);
              }}
              className={`flex flex-col items-center justify-center min-w-[54px] h-full transition-colors relative ${
                active ? 'text-primary font-bold' : 'text-steel hover:text-ink'
              }`}
            >
              <div className="relative">
                <Icon size={20} className={active ? 'text-primary' : 'text-steel'} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-primary text-on-primary text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border-2 border-canvas">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="text-xs mt-1 font-semibold">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};
