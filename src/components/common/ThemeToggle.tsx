import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useThemeStore } from '../../stores/themeStore';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
  christmasHeader?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className = '',
  showLabel = false,
  christmasHeader = false,
}) => {
  const { theme, toggleTheme } = useThemeStore();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
      aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      className={`relative inline-flex items-center justify-center p-2 rounded-full border transition-all shadow-xs cursor-pointer group ${
        christmasHeader
          ? 'border-[#E5C98E]/35 bg-white/10 hover:bg-white/20 active:bg-white/25 text-[#FFF8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C98E]/50'
          : 'border-hairline-soft bg-canvas hover:bg-surface-soft text-ink'
      } ${className}`}
    >
      <div className="relative w-4 h-4 flex items-center justify-center">
        {isDark ? (
          <Sun size={16} className={christmasHeader ? 'text-[#F5D89A]' : 'text-amber-400'} />
        ) : (
          <Moon
            size={16}
            className={
              christmasHeader
                ? 'text-[#FFF8F0]/90 group-hover:text-[#F5D89A] transition-colors'
                : 'text-steel group-hover:text-ink-deep transition-colors'
            }
          />
        )}
      </div>
      {showLabel && (
        <span className="ml-2 text-xs font-semibold select-none">
          {isDark ? 'Chế độ sáng' : 'Chế độ tối'}
        </span>
      )}
    </button>
  );
};
