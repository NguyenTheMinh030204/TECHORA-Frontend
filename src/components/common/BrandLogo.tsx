import React from 'react';

interface BrandLogoProps {
  showSubtitle?: boolean;
  showWordmark?: boolean;
  compact?: boolean;
  layout?: 'horizontal' | 'stacked';
  subtitle?: string;
  forceDarkSurface?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  showSubtitle = true,
  showWordmark = true,
  compact = false,
  layout = 'horizontal',
  subtitle = 'Thiết bị công nghệ chính hãng',
  forceDarkSurface = false,
}) => {
  const symbolHeightClass = compact
    ? 'h-7 sm:h-9'
    : layout === 'stacked'
    ? 'h-12 sm:h-14'
    : 'h-7 sm:h-10';

  const wordmarkHeightClass = compact
    ? 'h-[13px] sm:h-[17px]'
    : layout === 'stacked'
    ? 'h-[18px] sm:h-[22px]'
    : 'h-[13px] sm:h-[19px]';

  const symbolNode = (
    <span className="techora-eagle-mark relative inline-flex items-center justify-center flex-shrink-0 transition-transform duration-200 ease-out">
      <span className="inline-flex items-center justify-center">
        {!forceDarkSurface && (
          <img
            src="/techora-symbol.png"
            alt="TECHORA"
            decoding="async"
            className={`${symbolHeightClass} w-auto object-contain select-none dark:hidden`}
          />
        )}
        <img
          src="/techora-symbol-dark.png"
          alt="TECHORA"
          decoding="async"
          className={`${symbolHeightClass} w-auto object-contain select-none ${
            forceDarkSurface ? 'block' : 'hidden dark:block'
          }`}
        />
      </span>
    </span>
  );

  const wordmarkNode = showWordmark && (
    <div
      className={`flex flex-col min-w-0 ${
        layout === 'stacked' ? 'items-center text-center' : ''
      }`}
    >
      <span className="sr-only">TECHORA</span>
      {!forceDarkSurface && (
        <img
          src="/techora-wordmark.png"
          alt="TECHORA"
          aria-hidden="true"
          decoding="async"
          className={`${wordmarkHeightClass} w-auto object-contain select-none dark:hidden`}
        />
      )}
      <img
        src="/techora-wordmark-dark.png"
        alt="TECHORA"
        aria-hidden="true"
        decoding="async"
        className={`${wordmarkHeightClass} w-auto object-contain select-none ${
          forceDarkSurface ? 'block' : 'hidden dark:block'
        }`}
      />
      {showSubtitle && (
        <span
          className={`text-[10px] font-medium hidden sm:block mt-1 truncate tracking-normal ${
            forceDarkSurface ? 'text-[#F5E6D0]/85' : 'text-steel'
          }`}
        >
          {subtitle}
        </span>
      )}
    </div>
  );

  if (layout === 'stacked') {
    return (
      <span className="inline-flex flex-col items-center gap-2">
        {symbolNode}
        {wordmarkNode}
      </span>
    );
  }

  return (
    <>
      {symbolNode}
      {wordmarkNode}
    </>
  );
};
