import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Search, ShoppingBag, User, Heart, Scale, ChevronDown, Sparkles, LogOut, X, Clock, Trash2 } from 'lucide-react';
import { useCartStore } from '../../stores/cartStore';
import { useWishlistStore } from '../../stores/wishlistStore';
import { useCompareStore } from '../../stores/compareStore';
import { useAuthStore } from '../../stores/authStore';
import { useToastStore } from '../../stores/toastStore';
import { productService } from '../../services/productService';
import { searchHistoryService, SearchHistoryEntry } from '../../services/searchHistoryService';
import { Product } from '../../types/product';
import { formatVND } from '../common/PriceDisplay';
import { NotificationBell } from '../common/NotificationBell';
import { ThemeToggle } from '../common/ThemeToggle';
import { NoelToggle } from '../common/NoelToggle';
import { AccessibleModal } from '../common/AccessibleModal';
import { CategoryMegaMenu } from './CategoryMegaMenu';
import { BrandLogo } from '../common/BrandLogo';
import { getRoleLabel, getRoleBadgeClass } from '../../utils/vietnameseLabels';
import { useNoelStore } from '../../stores/noelStore';

// Restrained warm-white & Champagne Gold micro-lights along the Christmas Header's bottom hairline
const HEADER_CHRISTMAS_LIGHTS = [
  { x: 96, y: 6.2, delay: '0s' },
  { x: 214, y: 8.6, delay: '1.3s' },
  { x: 356, y: 5.8, delay: '0.6s' },
  { x: 492, y: 8.4, delay: '2.1s' },
  { x: 634, y: 6.0, delay: '0.9s' },
  { x: 768, y: 8.8, delay: '1.7s' },
  { x: 904, y: 5.9, delay: '0.3s' },
  { x: 1038, y: 8.3, delay: '2.4s' },
  { x: 1172, y: 6.4, delay: '1.1s' },
  { x: 1316, y: 8.0, delay: '1.9s' },
] as const;

export const Header: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchingSuggest, setIsSearchingSuggest] = useState(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const searchContainerRef = useRef<HTMLFormElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLAnchorElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    setSearchTerm(qParam);
    setShowSuggestions(false);
  }, [location.pathname, location.search, searchParams]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Tìm kiếm gợi ý sản phẩm theo thời gian thực khi gõ (debounce 180ms)
  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) {
      setSuggestions([]);
      setTotalMatched(0);
      setIsSearchingSuggest(false);
      return;
    }

    let cancelled = false;
    setIsSearchingSuggest(true);
    const timer = setTimeout(async () => {
      try {
        const res = await productService.getSearchSuggestions(q, 5);
        if (!cancelled) {
          setSuggestions(res.items);
          setTotalMatched(res.total);
        }
      } finally {
        if (!cancelled) setIsSearchingSuggest(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const totalCartCount = useCartStore((state) => state.getTotalCount());
  const prevCartCountRef = useRef(totalCartCount);
  const [cartPop, setCartPop] = useState(false);

  useEffect(() => {
    if (totalCartCount > prevCartCountRef.current) {
      setCartPop(true);
      const t = window.setTimeout(() => setCartPop(false), 420);
      prevCartCountRef.current = totalCartCount;
      return () => window.clearTimeout(t);
    }
    prevCartCountRef.current = totalCartCount;
  }, [totalCartCount]);
  const wishlistCount = useWishlistStore((state) => state.getCount());
  const compareCount = useCompareStore((state) => state.productIds.length);
  const { user, isAuthenticated, logout } = useAuthStore();
  const { showToast } = useToastStore();
  const isNoel = useNoelStore((s) => s.isNoel);

  // Tải lịch sử tìm kiếm riêng theo từng tài khoản (hoặc guest nếu chưa đăng nhập)
  useEffect(() => {
    let active = true;
    searchHistoryService.list(isAuthenticated).then((items) => {
      if (active) setSearchHistory(items);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.userId]);

  const recordAndNavigateSearch = (rawKeyword: string) => {
    const trimmed = rawKeyword.trim();
    setShowSuggestions(false);
    if (!trimmed) {
      if (location.pathname === '/products' && searchParams.has('q')) {
        navigate('/products');
      }
      return;
    }
    searchHistoryService.save(trimmed, isAuthenticated).then((items) => {
      if (items.length > 0) setSearchHistory(items);
    });
    navigate(`/products?q=${encodeURIComponent(trimmed)}`);
  };

  const handleRemoveHistoryItem = async (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    e.stopPropagation();
    setSearchHistory((prev) => prev.filter((item) => item.id !== id));
    await searchHistoryService.remove(id, isAuthenticated);
  };

  const handleClearAllHistory = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSearchHistory([]);
    await searchHistoryService.clear(isAuthenticated);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    recordAndNavigateSearch(searchTerm);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setSuggestions([]);
    setTotalMatched(0);
    setShowSuggestions(false);
    if (location.pathname === '/products' && searchParams.has('q')) {
      navigate('/products');
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-colors ${
        isNoel
          ? 'bg-gradient-to-b from-[#9E1C2C] via-[#8A1625] to-[#76121F] dark:from-[#6A121E] dark:via-[#580E18] dark:to-[#470B13] border-b border-[#E5C98E]/50 shadow-[0_2px_12px_rgba(118,18,31,0.2)]'
          : 'bg-canvas border-b border-hairline-soft'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6 relative">
        
        <Link to="/" className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0 group">
          <BrandLogo forceDarkSurface={isNoel} />
        </Link>

        <CategoryMegaMenu christmasTheme={isNoel} />

        {/* Thanh tìm kiếm & dropdown gợi ý */}
        <form ref={searchContainerRef} onSubmit={handleSearch} className="flex-1 max-w-xl relative">
          <input
            type="text"
            value={searchTerm}
            onFocus={() => {
              if (searchTerm.trim() || searchHistory.length > 0) {
                setShowSuggestions(true);
              }
            }}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setShowSuggestions(Boolean(e.target.value.trim()) || searchHistory.length > 0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setShowSuggestions(false);
            }}
            placeholder="Bạn muốn mua gì hôm nay?"
            className={`w-full h-10 pl-10 pr-20 sm:pr-32 text-sm rounded-full border focus:outline-none transition-all ${
              isNoel
                ? 'bg-[#FFFDF9] hover:bg-white focus:bg-white text-[#1F2937] placeholder:text-[#6B7280] border-[#E5C98E]/45 focus:border-[#E5C98E] focus:ring-2 focus:ring-[#E5C98E]/25 shadow-xs'
                : 'bg-surface-soft hover:bg-hairline-soft/30 focus:bg-canvas text-ink placeholder:text-steel border-hairline-soft focus:border-fb-blue'
            }`}
          />
          <Search
            size={16}
            className={`absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 ${
              isNoel ? 'text-[#741D27]/70' : 'text-steel'
            }`}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Xóa tìm kiếm"
              title="Xóa tìm kiếm"
              className={`absolute right-10 sm:right-24 top-1/2 -translate-y-1/2 p-2 rounded-full transition-colors ${
                isNoel
                  ? 'text-[#6B7280] hover:text-[#1F2937] hover:bg-black/5'
                  : 'text-steel hover:text-ink hover:bg-hairline-soft/50'
              }`}
            >
              <X size={14} />
            </button>
          )}
          <button
            type="submit"
            aria-label="Tìm kiếm sản phẩm"
            title="Tìm kiếm sản phẩm"
            className={`absolute right-1 top-1/2 -translate-y-1/2 text-xs font-bold px-2.5 sm:px-3.5 py-1.5 rounded-full transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              isNoel
                ? 'bg-[#941928] hover:bg-[#7A1320] active:bg-[#640F1A] text-[#FFF8F0]'
                : 'bg-primary hover:bg-primary-deep active:bg-primary-deep text-on-primary'
            }`}
          >
            <Search size={13} className="sm:hidden" />
            <span className="hidden sm:inline">Tìm kiếm</span>
          </button>

          {showSuggestions && !searchTerm.trim() && searchHistory.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-canvas border border-hairline-soft rounded-2xl shadow-summary p-4 z-50 animate-in fade-in duration-150">
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-steel flex items-center gap-1.5">
                  <Clock size={13} />
                  <span>Lịch sử tìm kiếm gần đây</span>
                </h4>
                <button
                  type="button"
                  onClick={handleClearAllHistory}
                  className="text-[11px] font-semibold text-steel hover:text-rose-600 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 size={12} />
                  <span>Xóa tất cả</span>
                </button>
              </div>
              <div className="divide-y divide-hairline-soft/60">
                {searchHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2 px-2 rounded-lg hover:bg-surface-soft/80 transition-colors group"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm(item.keyword);
                        recordAndNavigateSearch(item.keyword);
                      }}
                      className="flex-1 flex items-center gap-2.5 text-left text-xs text-ink font-medium truncate cursor-pointer"
                    >
                      <Clock size={13} className="text-steel flex-shrink-0" />
                      <span className="truncate">{item.keyword}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveHistoryItem(e, item.id)}
                      aria-label={`Xóa "${item.keyword}" khỏi lịch sử tìm kiếm`}
                      className="p-1 rounded-full text-steel hover:text-ink hover:bg-hairline-soft/60 opacity-70 group-hover:opacity-100 transition cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showSuggestions && searchTerm.trim() && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-canvas border border-hairline-soft rounded-2xl shadow-summary p-4 z-50 animate-in fade-in duration-150">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-ink-deep">Sản phẩm đề xuất</h4>
                {totalMatched > 0 && (
                  <span className="text-[11px] font-medium text-steel">
                    Tìm thấy {totalMatched} sản phẩm
                  </span>
                )}
              </div>

              {isSearchingSuggest && suggestions.length === 0 ? (
                <div className="py-6 text-center text-xs text-steel">
                  Đang tìm sản phẩm phù hợp...
                </div>
              ) : suggestions.length === 0 ? (
                <div className="py-5 text-center text-xs text-steel">
                  Không tìm thấy sản phẩm nào khớp với <strong className="text-ink-deep">"{searchTerm.trim()}"</strong>
                </div>
              ) : (
                <div className="divide-y divide-hairline-soft max-h-[380px] overflow-y-auto no-scrollbar">
                  {suggestions.map((prod) => {
                    const firstVar = prod.variants?.[0];
                    const salePrice = firstVar?.salePrice || 0;
                    const listPrice = firstVar?.listPrice || salePrice;
                    const specSummary = [
                      firstVar?.ramGb ? `${firstVar.ramGb}GB` : null,
                      firstVar?.romGb ? (firstVar.romGb >= 1024 ? '1TB' : `${firstVar.romGb}GB`) : null,
                      firstVar?.color && firstVar.color !== 'Mặc định' ? firstVar.color : null,
                    ]
                      .filter(Boolean)
                      .join(' / ');

                    return (
                      <Link
                        key={prod.productId}
                        to={`/product/${prod.productId}`}
                        onClick={() => setShowSuggestions(false)}
                        className="flex items-start gap-3.5 py-2.5 px-2 -mx-2 rounded-xl hover:bg-surface-soft transition-colors group"
                      >
                        <img
                          src={prod.thumbnail || firstVar?.imageUrl || '/techora-symbol.png'}
                          alt={prod.name}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = '/techora-symbol.png';
                          }}
                          className="w-14 h-14 rounded-lg object-contain bg-canvas border border-hairline-soft p-1 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs sm:text-sm font-medium text-charcoal group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                            {prod.name}
                            {specSummary ? ` (${specSummary})` : ''}
                          </div>
                          <div className="mt-1 flex flex-col">
                            <span className="text-sm font-bold text-critical leading-tight">
                              {formatVND(salePrice)}
                            </span>
                            {listPrice > 0 && (
                              <span className="text-xs text-steel line-through leading-tight mt-0.5">
                                {formatVND(listPrice)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}

              {suggestions.length > 0 && (
                <button
                  type="submit"
                  className="mt-3 pt-2.5 border-t border-hairline-soft w-full text-center text-xs font-bold text-primary hover:underline cursor-pointer"
                >
                  Xem tất cả {totalMatched} kết quả cho "{searchTerm.trim()}" &rarr;
                </button>
              )}
            </div>
          )}
        </form>

        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          
          <Link
            to="/compare"
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-colors relative flex-shrink-0 ${
              isNoel
                ? 'bg-white/10 border-[#E5C98E]/35 text-[#FFF8F0] hover:bg-white/20 active:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C98E]/50'
                : 'bg-canvas border-hairline-soft text-ink hover:bg-surface-soft active:bg-hairline-soft'
            }`}
            title="So sánh cấu hình sản phẩm"
            aria-label={compareCount > 0 ? `So sánh cấu hình sản phẩm (${compareCount})` : 'So sánh cấu hình sản phẩm'}
          >
            <Scale size={16} className="sm:w-[18px] sm:h-[18px]" />
            {compareCount > 0 && (
              <span
                className={`absolute -top-1 -right-1 text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ${
                  isNoel ? 'bg-[#E5C98E] text-[#3B0A11] ring-1 ring-[#5B0F1A]' : 'bg-primary text-on-primary'
                }`}
              >
                {compareCount}
              </span>
            )}
          </Link>

          <Link
            to="/wishlist"
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-colors relative flex-shrink-0 ${
              isNoel
                ? 'bg-white/10 border-[#E5C98E]/35 text-[#FFF8F0] hover:bg-white/20 active:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C98E]/50'
                : 'bg-canvas border-hairline-soft text-ink hover:bg-surface-soft active:bg-hairline-soft'
            }`}
            title="Danh sách sản phẩm yêu thích"
            aria-label={wishlistCount > 0 ? `Danh sách sản phẩm yêu thích (${wishlistCount})` : 'Danh sách sản phẩm yêu thích'}
          >
            <Heart size={16} className="sm:w-[18px] sm:h-[18px]" />
            {wishlistCount > 0 && (
              <span
                className={`absolute -top-1 -right-1 text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ${
                  isNoel ? 'bg-[#E5C98E] text-[#3B0A11] ring-1 ring-[#5B0F1A]' : 'bg-critical text-on-primary'
                }`}
              >
                {wishlistCount}
              </span>
            )}
          </Link>

          <NoelToggle />
          <ThemeToggle christmasHeader={isNoel} />

          {/* Thông báo (Bảng Notifications - hiện trên màn hình tablet/desktop, mobile xem trong Account) */}
          <div className="hidden md:flex items-center">
            <NotificationBell christmasHeader={isNoel} />
          </div>

          {/* Menu tài khoản (tablet/desktop; mobile dùng MobileBottomNav) */}
          <div
            ref={accountMenuRef}
            className="relative group hidden md:block"
            onMouseEnter={() => setIsAccountMenuOpen(true)}
            onMouseLeave={() => setIsAccountMenuOpen(false)}
            onFocus={() => setIsAccountMenuOpen(true)}
            onBlur={(e) => {
              if (!accountMenuRef.current?.contains(e.relatedTarget as Node)) {
                setIsAccountMenuOpen(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsAccountMenuOpen(false);
                accountTriggerRef.current?.blur();
              }
            }}
          >
            <Link
              ref={accountTriggerRef}
              to={isAuthenticated? "/account": "/auth"}
              aria-haspopup="menu"
              aria-expanded={isAccountMenuOpen}
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
                isNoel
                  ? 'bg-white/10 hover:bg-white/20 text-[#FFF8F0] border-[#E5C98E]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C98E]/50'
                  : 'text-ink hover:text-ink-deep border-hairline-soft hover:bg-surface-soft'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs ${
                  isNoel ? 'bg-[#C5A46A]/25 text-[#FFF8F0]' : 'bg-surface-soft text-ink'
                }`}
              >
                {isAuthenticated && user ? (
                  user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                  ) : (
                    user.fullName.charAt(0)
                  )
                ) : (
                  <User size={14} className={isNoel ? 'text-[#F5E4B8]' : 'text-steel'} />
                )}
              </div>
              <span className="hidden sm:inline">
                {isAuthenticated && user? user.fullName.split(' ').slice(-1)[0]: 'Tài khoản'}
              </span>
              <ChevronDown
                size={12}
                className={`hidden sm:block ${isNoel ? 'text-[#E5C98E]/80' : 'text-steel'}`}
              />
            </Link>

            <div
              role="menu"
              aria-label="Menu tài khoản"
              className={`absolute right-0 top-full pt-2 z-50 min-w-[220px] animate-in fade-in duration-150 ${
                isAccountMenuOpen ? 'block' : 'hidden group-hover:block group-focus-within:block'
              }`}
            >
              <div className="bg-canvas border border-hairline-soft rounded-xl shadow-summary p-2 text-xs space-y-1">
                {isAuthenticated && user? (
                  <>
                    <div className="px-3 py-2 border-b border-hairline-soft mb-1">
                      <div className="font-bold text-ink-deep line-clamp-1">{user.fullName}</div>
                      <div className="text-[11px] text-steel font-mono mt-0.5">{user.phone}</div>
                      <div
                        className={`mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getRoleBadgeClass(user.role)}`}
                      >
                        <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current" />
                        <span>{getRoleLabel(user.role)}</span>
                      </div>
                    </div>
                    <Link
                      to="/account?tab=profile"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Thông tin & Sổ địa chỉ
                    </Link>
                    <Link
                      to="/orders"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Đơn hàng của tôi
                    </Link>
                    <Link
                      to="/notifications"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Thông báo của bạn
                    </Link>
                    <Link
                      to="/account?tab=support"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Lịch sử hỗ trợ
                    </Link>
                    {(user.role === 'STAFF' || user.role === 'ADMIN') && (
                      <Link
                        to="/admin"
                        className="block px-3 py-2 rounded-lg text-primary hover:bg-surface-soft font-bold transition border-t border-hairline-soft pt-2"
                      >
                        Vào Cổng Quản trị &rarr;
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowLogoutModal(true)}
                      className="w-full text-left px-3 py-2 rounded-lg text-critical hover:bg-critical/10 font-bold transition flex items-center gap-2 border-t border-hairline-soft pt-2 mt-1 cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>Đăng xuất</span>
                    </button>
                  </>
                ): (
                  <div className="p-3 space-y-2">
                    <div className="text-steel text-xs leading-snug">
                      Đăng nhập để theo dõi đơn hàng và lưu ưu đãi mua sắm.
                    </div>
                    <Link
                      to="/auth?mode=login"
                      className="block w-full py-2.5 text-center bg-primary hover:bg-primary-deep text-on-primary font-bold rounded-full text-xs transition"
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      to="/auth?mode=register"
                      className="block w-full py-2.5 text-center bg-surface-soft hover:bg-hairline-soft text-ink font-bold rounded-full text-xs transition"
                    >
                      Đăng ký thành viên
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Nút giỏ hàng (tablet/desktop; mobile dùng MobileBottomNav) */}
          <Link
            to="/cart"
            data-cart-target="true"
            aria-label={totalCartCount > 0 ? `Giỏ hàng (${totalCartCount} sản phẩm)` : 'Giỏ hàng'}
            className={`hidden md:flex items-center gap-2 px-4 py-2 rounded-full transition-colors flex-shrink-0 ${
              isNoel
                ? 'bg-[#FFFDF9] hover:bg-white active:bg-[#F5ECE0] text-[#881624] border border-[#E5C98E]/70 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C98E]/60'
                : 'bg-primary hover:bg-primary-deep active:bg-primary-deep text-on-primary'
            }`}
          >
            <div className="relative">
              <ShoppingBag size={17} />
              {totalCartCount > 0 && (
                <span
                  className={`ng-cart-badge absolute -top-2 -right-2 text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center transition-transform duration-300 ease-out ${
                    isNoel ? 'bg-[#B0141B] text-[#FFF8F0]' : 'bg-warning text-slate-950'
                  } ${cartPop ? 'ng-cart-bump ring-2 ring-warning/50' : 'scale-100'}`}
                >
                  {totalCartCount}
                </span>
              )}
            </div>
            <span className="text-xs font-bold hidden lg:inline">Giỏ hàng</span>
          </Link>

        </div>

      </div>

      {/* Hộp thoại xác nhận đăng xuất */}
      <AccessibleModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        labelledBy="logout-modal-title"
        className="max-w-sm w-full bg-canvas border border-hairline-soft rounded-xl p-6 shadow-elevated space-y-4 text-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-hairline-soft">
          <h4 id="logout-modal-title" className="font-bold text-ink-deep text-sm flex items-center gap-2">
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
            className="btn-ghost px-4 py-2 text-xs font-bold rounded-full"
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
            className="bg-critical hover:bg-critical-strong text-canvas px-5 py-2 text-xs font-bold rounded-full shadow-xs transition-colors"
          >
            Đăng xuất
          </button>
        </div>
      </AccessibleModal>

      {isNoel && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute left-0 right-0 -bottom-[9px] h-[10px] overflow-hidden z-10"
        >
          <svg
            viewBox="0 0 1440 10"
            preserveAspectRatio="xMidYMin slice"
            className="w-full h-[10px] block"
          >
            <path
              d="M0 1 Q180 8 360 2 T720 3 T1080 3 T1440 1"
              fill="none"
              stroke="#DFC07F"
              strokeWidth="0.85"
              strokeOpacity="0.55"
            />
            {HEADER_CHRISTMAS_LIGHTS.map((pt, idx) => (
              <g
                key={pt.x}
                className={`ng-header-bulb ${idx % 2 === 1 ? 'hidden sm:inline' : ''}`}
                style={{ animationDelay: pt.delay }}
              >
                <circle cx={pt.x} cy={pt.y} r={3.6} fill="#DFC07F" opacity={0.22} />
                <circle cx={pt.x} cy={pt.y} r={1.45} fill="#FFF7DF" />
              </g>
            ))}
          </svg>
        </div>
      )}
    </header>
  );
};
