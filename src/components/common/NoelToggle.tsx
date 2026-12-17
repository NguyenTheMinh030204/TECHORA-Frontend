import React from 'react';
import { useNoelStore } from '../../stores/noelStore';
import { NoelSnowflakeSvg } from './NoelOverlay';

interface NoelToggleProps {
  className?: string;
}

/**
 * Nút bật/tắt nhanh chế độ giao diện Giáng Sinh (Noel).
 */
export const NoelToggle: React.FC<NoelToggleProps> = ({ className = '' }) => {
  const { isNoel, toggleNoel } = useNoelStore();

  return (
    <button
      type="button"
      onClick={toggleNoel}
      aria-pressed={isNoel}
      title={isNoel ? 'Tắt hiệu ứng Giáng Sinh' : 'Bật giao diện Giáng Sinh'}
      aria-label={isNoel ? 'Tắt hiệu ứng Giáng Sinh' : 'Bật giao diện Giáng Sinh'}
      className={`relative inline-flex items-center justify-center p-2 rounded-full border transition-all shadow-xs cursor-pointer ${
        isNoel
          ? 'border-[#E5C98E]/65 bg-[#C5A46A]/22 hover:bg-[#C5A46A]/35 active:bg-[#C5A46A]/40 text-[#F7E3B5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C98E]/55'
          : 'border-hairline-soft bg-canvas hover:bg-surface-soft text-steel hover:text-ink-deep'
      } ${className}`}
    >
      <NoelSnowflakeSvg className={`w-4 h-4 ${isNoel ? 'animate-[spin_12s_linear_infinite] motion-reduce:animate-none' : ''}`} />
    </button>
  );
};
