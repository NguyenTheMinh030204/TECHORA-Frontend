import React, { useEffect, useRef } from 'react';
import { useNoelStore } from '../../stores/noelStore';
import { useThemeStore } from '../../stores/themeStore';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

/**
 * Lớp tuyết rơi nhẹ toàn trang (Canvas 60fps, pointer-events-none).
 * Tự động tắt khi người dùng tắt chế độ Noel hoặc bật prefers-reduced-motion.
 */
export const NoelSnowfall: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  const theme = useThemeStore((s) => s.theme);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isNoel || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = width < 640 ? 22 : 42;
    const flakes: Flake[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 4 + Math.random() * 6.5, // Kích thước tinh thể tuyết
      vy: 0.45 + Math.random() * 0.8,
      vx: (Math.random() - 0.5) * 0.28,
      alpha: 0.45 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    }));

    // Vẽ sẵn tinh thể tuyết 6 cánh giống trong banner lên canvas ẩn để render 60fps siêu mượt
    const createSnowSprite = (strokeColor: string): HTMLCanvasElement => {
      const sprite = document.createElement('canvas');
      sprite.width = 48;
      sprite.height = 48;
      const sctx = sprite.getContext('2d');
      if (sctx) {
        sctx.translate(24, 24);
        sctx.strokeStyle = strokeColor;
        sctx.lineWidth = 2.4;
        sctx.lineCap = 'round';
        sctx.lineJoin = 'round';
        for (let i = 0; i < 6; i++) {
          sctx.save();
          sctx.rotate((i * Math.PI) / 3);
          // Trục chính
          sctx.beginPath();
          sctx.moveTo(0, 0);
          sctx.lineTo(0, -18);
          sctx.stroke();
          // Nhánh chữ V ngoài
          sctx.beginPath();
          sctx.moveTo(-4.5, -12.5);
          sctx.lineTo(0, -8.5);
          sctx.lineTo(4.5, -12.5);
          sctx.stroke();
          // Nhánh chữ V trong
          sctx.beginPath();
          sctx.moveTo(-3, -6.5);
          sctx.lineTo(0, -4);
          sctx.lineTo(3, -6.5);
          sctx.stroke();
          sctx.restore();
        }
        sctx.beginPath();
        sctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        sctx.fillStyle = strokeColor;
        sctx.fill();
      }
      return sprite;
    };

    const lightSprite = createSnowSprite('rgba(125, 211, 252, 0.92)');
    const darkSprite = createSnowSprite('rgba(255, 255, 255, 0.95)');

    let rafId = 0;
    let tick = 0;

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize, { passive: true });

    const render = () => {
      tick += 0.015;
      ctx.clearRect(0, 0, width, height);
      const isDark = theme === 'dark';
      const sprite = isDark ? darkSprite : lightSprite;

      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(tick + f.phase) * 0.28;

        if (f.y > height + 16) {
          f.y = -16;
          f.x = Math.random() * width;
        }
        if (f.x > width + 16) f.x = -16;
        if (f.x < -16) f.x = width + 16;

        const size = f.r * 2;
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.translate(f.x, f.y);
        ctx.rotate(tick * 0.4 + f.phase);
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(rafId);
    };
  }, [isNoel, theme]);

  if (!isNoel) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30 w-full h-full"
    />
  );
};

/**
 * Icon tinh thể tuyết 6 cánh sắc nét đồng bộ với bông tuyết trên banner.
 */
export const NoelSnowflakeSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
    <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
    <path d="M4.2 10.2l3.4-1-1-3.4M19.8 13.8l-3.4 1 1 3.4" />
    <path d="M19.8 10.2l-3.4-1 1-3.4M4.2 13.8l3.4 1-1 3.4" />
  </svg>
);

/**
 * Mũ Noel ôm vừa vặn phía trên biểu tượng TECHORA trên Header.
 */
export const NoelSantaHatSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 40 28" fill="none" aria-hidden="true" className={className}>
    <path
      d="M7 21C9 10 17 3 27 4.5C31 5 34 8 34.5 11.5C31 10.5 27 11.5 25 14.5L26 21H7Z"
      fill="#C81E37"
      stroke="#9F1239"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path
      d="M11 18C13 11 18 7 25 6.5"
      stroke="#FB7185"
      strokeWidth="1.4"
      strokeLinecap="round"
      opacity="0.7"
    />
    <rect x="4.5" y="19" width="24" height="6" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
    <circle cx="34.5" cy="12" r="3.4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
  </svg>
);

/**
 * Cây thông Noel phủ tuyết nhẹ (vector sắc nét).
 */
export const NoelPineTreeSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 64 80" fill="none" aria-hidden="true" className={className}>
    <rect x="28" y="64" width="8" height="12" rx="2" fill="#78350F" />
    <path d="M32 6L14 30H24L10 48H22L8 65H56L42 48H54L40 30H50L32 6Z" fill="#0F5132" />
    <path d="M32 6L14 30H32V6Z" fill="#15803D" opacity="0.6" />
    {/* Tuyết đọng nhẹ trên tán thông */}
    <path d="M32 6L24 17C27 18.5 30 16.5 32 17.5C34 18.5 37 16.5 40 17L32 6Z" fill="#F8FAFC" opacity="0.92" />
    <path d="M24 30L16 40C19 41 21 39.5 24 40.5Z" fill="#F8FAFC" opacity="0.75" />
    <path d="M40 30L48 40C45 41 43 39.5 40 40.5Z" fill="#F8FAFC" opacity="0.75" />
    {/* Ngôi sao & châu trang trí */}
    <path d="M32 3L34 7.5L38.8 8.1L35.3 11.4L36.2 16L32 13.7L27.8 16L28.7 11.4L25.2 8.1L30 7.5L32 3Z" fill="#FBBF24" />
    <circle cx="24" cy="39" r="2.3" fill="#E11D48" />
    <circle cx="38" cy="43" r="2.3" fill="#FBBF24" />
    <circle cx="22" cy="57" r="2.5" fill="#FBBF24" />
    <circle cx="41" cy="56" r="2.5" fill="#E11D48" />
  </svg>
);

/**
 * Hairline Champagne Gold & Burgundy finish accent at the bottom edge of the Footer in Christmas Mode.
 */
export const NoelBottomSnowBank: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  if (!isNoel) return null;

  return (
    <div
      className="w-full h-[2px] pointer-events-none select-none bg-gradient-to-r from-[#741D27]/75 via-[#C5A46A]/90 to-[#741D27]/75"
      aria-hidden="true"
    />
  );
};

const FOOTER_DECOR_ANIM_CSS = `
@keyframes ng-footer-pinpoint {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.95; }
}
.ng-footer-pinpoint {
  animation: ng-footer-pinpoint 5.4s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .ng-footer-pinpoint {
    animation: none;
    opacity: 0.72;
  }
}
`;

// Irregularly spaced micro-light pinpoints along the Footer's top edge hairline
const FOOTER_EDGE_LIGHTS = [
  { x: 118, y: 8.5, delay: '0s', duration: '5.2s', desktopOnly: false },
  { x: 294, y: 12.2, delay: '1.8s', duration: '6.1s', desktopOnly: true },
  { x: 512, y: 7.4, delay: '0.7s', duration: '4.9s', desktopOnly: false },
  { x: 748, y: 11.6, delay: '2.4s', duration: '5.7s', desktopOnly: true },
  { x: 964, y: 6.8, delay: '1.1s', duration: '5.0s', desktopOnly: true },
  { x: 1162, y: 12.4, delay: '2.1s', duration: '6.3s', desktopOnly: false },
  { x: 1324, y: 8.2, delay: '0.4s', duration: '4.8s', desktopOnly: true },
] as const;

/**
 * Embedded Christmas decorative environment layered directly inside the Footer:
 * subtle warm corner ambience, top-edge Champagne Gold hairline with micro-light pinpoints,
 * asymmetrical top-right pendant threads, and a restrained bottom-right geometric star watermark.
 */
export const NoelFooterDecor: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  if (!isNoel) return null;

  return (
    <div
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <style>{FOOTER_DECOR_ANIM_CSS}</style>

      {/* Soft warm corner ambient depth balanced for both Warm Cream (Light) and Burgundy-Charcoal (Dark) */}
      <div
        className="absolute -top-20 -right-16 w-[360px] h-[220px] rounded-full opacity-90 dark:opacity-80"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(197, 164, 106, 0.14) 0%, rgba(197, 164, 106, 0) 70%)',
        }}
      />
      <div
        className="absolute -bottom-24 -left-16 w-[320px] h-[210px] rounded-full opacity-80 dark:opacity-95"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(155, 27, 43, 0.08) 0%, rgba(155, 27, 43, 0) 72%)',
        }}
      />

      {/* Top border transition: delicate Champagne Gold sweeping wire + micro-light pinpoints */}
      <svg
        viewBox="0 0 1440 20"
        preserveAspectRatio="none"
        className="absolute top-0 left-0 w-full h-[18px] block"
        fill="none"
      >
        <path
          d="M0 1 Q180 14 380 8 T780 11 T1160 12 T1440 2"
          stroke="#C5A46A"
          strokeWidth="0.8"
          strokeOpacity="0.42"
        />
        {FOOTER_EDGE_LIGHTS.map((pt, idx) => (
          <g
            key={idx}
            className={`ng-footer-pinpoint ${pt.desktopOnly ? 'hidden sm:inline' : ''}`}
            style={{ animationDelay: pt.delay, animationDuration: pt.duration }}
          >
            <circle cx={pt.x} cy={pt.y} r="4.5" fill="#C5A46A" fillOpacity="0.16" />
            <circle cx={pt.x} cy={pt.y} r="1.5" fill="#F5E4B8" />
          </g>
        ))}
      </svg>

      {/* Asymmetrical top-right architectural pendant threads descending from the top border */}
      <svg
        viewBox="0 0 76 52"
        className="hidden md:block absolute top-0 right-5 lg:right-10 w-[76px] h-[52px]"
        fill="none"
      >
        {/* Thread 1 (short, Champagne Gold diamond) */}
        <line x1="14" y1="0" x2="14" y2="18" stroke="#C5A46A" strokeWidth="0.75" strokeOpacity="0.65" />
        <path d="M14 18 L17.5 22 L14 26 L10.5 22 Z" fill="#C5A46A" fillOpacity="0.8" />

        {/* Thread 2 (primary, Burgundy faceted star drop) */}
        <line x1="38" y1="0" x2="38" y2="33" stroke="#C5A46A" strokeWidth="0.8" strokeOpacity="0.7" />
        <circle cx="38" cy="33" r="1.2" fill="#C5A46A" />
        <path
          d="M38 34.5 L40 39.5 L45 41.5 L40 43.5 L38 48.5 L36 43.5 L31 41.5 L36 39.5 Z"
          fill="#741D27"
          stroke="#C5A46A"
          strokeWidth="0.65"
        />

        {/* Thread 3 (minimal, Champagne Gold micro-star) */}
        <line x1="60" y1="0" x2="60" y2="13" stroke="#C5A46A" strokeWidth="0.75" strokeOpacity="0.55" />
        <path
          d="M60 13.5 L61.2 16.3 L64 17.5 L61.2 18.7 L60 21.5 L58.8 18.7 L56 17.5 L58.8 16.3 Z"
          fill="#C5A46A"
          fillOpacity="0.85"
        />
      </svg>

      {/* Embedded precision geometric star watermark cropped naturally at bottom-right */}
      <svg
        viewBox="0 0 180 180"
        className="hidden md:block absolute -right-7 -bottom-9 w-[176px] h-[176px] text-[#9B1B2B] dark:text-[#C5A46A] opacity-[0.09] dark:opacity-[0.12]"
        fill="none"
      >
        <circle cx="90" cy="90" r="68" stroke="currentColor" strokeWidth="0.7" strokeDasharray="2 5" />
        <circle cx="90" cy="90" r="44" stroke="currentColor" strokeWidth="0.65" />
        <path d="M90 10 V170 M10 90 H170" stroke="currentColor" strokeWidth="0.75" />
        <path d="M33 33 L147 147 M147 33 L33 147" stroke="currentColor" strokeWidth="0.6" />
        <path
          d="M90 26 L98 82 L154 90 L98 98 L90 154 L82 98 L26 90 L82 82 Z"
          stroke="currentColor"
          strokeWidth="0.85"
        />
        <circle cx="90" cy="90" r="4" fill="currentColor" />
      </svg>

      {/* Subtle top-left balance micro-star */}
      <svg
        viewBox="0 0 20 20"
        className="hidden lg:block absolute top-5 left-5 w-4 h-4 text-[#C5A46A] opacity-[0.22] dark:opacity-[0.18]"
        fill="none"
      >
        <path
          d="M10 1 L11.6 8.4 L19 10 L11.6 11.6 L10 19 L8.4 11.6 L1 10 L8.4 8.4 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
};
