/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // TECHORA Official Brand Tokens (Dynamic Theme with CSS RGB Variables)
        primary: 'rgb(var(--color-primary-rgb, 176 20 27) / <alpha-value>)',            // Deep Crimson UI Primary
        'primary-deep': 'rgb(var(--color-primary-deep-rgb, 142 15 21) / <alpha-value>)', // Hover / active Deep Crimson
        'primary-soft': 'rgb(var(--color-primary-soft-rgb, 204 34 41) / <alpha-value>)', // Soft crimson tint
        'on-primary': '#FFFFFF',
        'ink-button': 'rgb(var(--color-ink-button-rgb, 176 20 27) / <alpha-value>)',     // Deep Crimson Primary CTA
        'on-ink-button': '#FFFFFF',
        'fb-blue': 'rgb(var(--color-primary-rgb, 176 20 27) / <alpha-value>)',           // Focus / active form control accent
        'meta-link': '#171717',
        'oculus-purple': '#B0141B',
        success: '#16A34A',
        'success-bg': '#22C55E',
        attention: '#D97706',
        warning: '#F59E0B',
        'warning-bg': '#FEF3C7',
        critical: '#EF4444',
        'critical-strong': '#DC2626',
        canvas: 'rgb(var(--color-canvas-rgb, 255 255 255) / <alpha-value>)',
        'page-bg': 'rgb(var(--color-page-bg-rgb, 247 247 247) / <alpha-value>)',
        'surface-soft': 'rgb(var(--color-surface-soft-rgb, 241 241 241) / <alpha-value>)',
        'ink-deep': 'rgb(var(--color-ink-deep-rgb, 23 23 23) / <alpha-value>)',
        ink: 'rgb(var(--color-ink-rgb, 32 32 32) / <alpha-value>)',
        charcoal: 'rgb(var(--color-charcoal-rgb, 64 64 64) / <alpha-value>)',
        slate: 'rgb(var(--color-slate-rgb, 82 82 82) / <alpha-value>)',
        steel: 'rgb(var(--color-steel-rgb, 115 115 115) / <alpha-value>)',
        stone: 'rgb(var(--color-stone-rgb, 140 140 140) / <alpha-value>)',
        hairline: 'rgb(var(--color-hairline-rgb, 229 229 229) / <alpha-value>)',
        'hairline-soft': 'rgb(var(--color-hairline-soft-rgb, 229 229 229) / <alpha-value>)',
        'disabled-text': 'rgb(var(--color-disabled-text-rgb, 163 163 163) / <alpha-value>)',

        // Compatibility Aliases
        brand: {
          50: 'rgb(var(--color-surface-soft-rgb, 241 241 241) / <alpha-value>)',
          100: 'rgb(var(--color-hairline-soft-rgb, 229 229 229) / <alpha-value>)',
          500: '#D71920',
          600: '#B51218',
          700: '#991015',
          black: '#171717',
          cobalt: '#D71920',
          'cobalt-deep': '#B51218',
          red: '#D71920',
          'red-dark': '#B51218',
          'red-light': '#FEF2F2',
          blue: '#D71920',
          'blue-dark': '#B51218',
          navy: '#171717',
        },
        surface: {
          bg: 'rgb(var(--color-page-bg-rgb, 247 247 247) / <alpha-value>)',
          card: 'rgb(var(--color-canvas-rgb, 255 255 255) / <alpha-value>)',
          muted: 'rgb(var(--color-surface-soft-rgb, 241 241 241) / <alpha-value>)',
          border: 'rgb(var(--color-hairline-soft-rgb, 229 229 229) / <alpha-value>)',
          dark: '#171717',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        brand: ['"Space Grotesk"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        // DESIGN-meta.md Typography Tokens
        'hero-display': ['64px', { lineHeight: '1.16', fontWeight: '500' }],
        'display-lg': ['48px', { lineHeight: '1.17', fontWeight: '500' }],
        'heading-lg': ['36px', { lineHeight: '1.28', fontWeight: '500' }],
        'heading-md': ['28px', { lineHeight: '1.21', fontWeight: '300' }],
        'heading-sm': ['24px', { lineHeight: '1.25', fontWeight: '500' }],
        'subtitle-lg': ['18px', { lineHeight: '1.44', fontWeight: '700' }],
        'subtitle-md': ['18px', { lineHeight: '1.44', fontWeight: '400' }],
        'body-md-bold': ['16px', { lineHeight: '1.50', fontWeight: '700', letterSpacing: '-0.16px' }],
        'body-md': ['16px', { lineHeight: '1.50', fontWeight: '400', letterSpacing: '-0.16px' }],
        'body-sm-bold': ['14px', { lineHeight: '1.43', fontWeight: '700', letterSpacing: '-0.14px' }],
        'body-sm': ['14px', { lineHeight: '1.43', fontWeight: '400', letterSpacing: '-0.14px' }],
        'caption-bold': ['12px', { lineHeight: '1.33', fontWeight: '700' }],
        'caption': ['12px', { lineHeight: '1.33', fontWeight: '400' }],
        'button-md': ['14px', { lineHeight: '1.43', fontWeight: '700', letterSpacing: '-0.14px' }],
        'link-md': ['16px', { lineHeight: '1.50', fontWeight: '700', letterSpacing: '-0.16px' }],

        // Tailwind standard mapping
        'xs': ['12px', { lineHeight: '1.33' }],
        'sm': ['14px', { lineHeight: '1.43', letterSpacing: '-0.14px' }],
        'base': ['16px', { lineHeight: '1.50', letterSpacing: '-0.16px' }],
        'lg': ['18px', { lineHeight: '1.44' }],
        'xl': ['24px', { lineHeight: '1.25' }],
        '2xl': ['28px', { lineHeight: '1.21' }],
        '3xl': ['36px', { lineHeight: '1.28' }],
        '4xl': ['48px', { lineHeight: '1.17' }],
        '5xl': ['64px', { lineHeight: '1.16' }],
      },
      spacing: {
        'xxs': '4px',
        'xs': '8px',
        'sm': '10px',
        'md': '12px',
        'base': '16px',
        'lg': '20px',
        'xl': '24px',
        'xxl': '32px',
        'xxxl': '40px',
        'section-sm': '48px',
        'section': '64px',
        'section-lg': '80px',
        'hero': '120px',
      },
      borderRadius: {
        'xs': '2px',
        'sm': '4px',
        'md': '6px',
        'lg': '8px',        // Ô nhập liệu, nút bấm nhỏ
        'xl': '12px',       // Thẻ nội dung tiêu chuẩn
        'xxl': '16px',      // Khối nội dung lớn, hộp thoại
        'xxxl': '20px',     // Biểu ngữ nổi bật
        'feature': '20px',
        'full': '9999px',   // Nút bo tròn, nhãn trạng thái
        'circle': '9999px',
        'card': '12px',
        'btn': '9999px',
        '2xl': '16px',
        '3xl': '20px',
      },
      boxShadow: {
        'none': 'none',
        'xs': '0 1px 2px 0 rgba(15, 23, 42, 0.05)',
        'subtle': '0 1px 2px 0 rgba(15, 23, 42, 0.06)',
        'sticky': '0 4px 12px -2px rgba(15, 23, 42, 0.08)',
        'summary': '0 2px 8px -2px rgba(15, 23, 42, 0.06)',
        'card': 'none',
        'elevated': '0 8px 24px -4px rgba(15, 23, 42, 0.10)',
        'header': 'none',
      }
    },
  },
  plugins: [],
}
