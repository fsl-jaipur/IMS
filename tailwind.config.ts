import type { Config } from 'tailwindcss';

// Every colour points at a CSS variable defined in app/globals.css.
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          0: 'var(--surface-0)',
          50: 'var(--surface-50)',
          100: 'var(--surface-100)',
        },
        border: {
          DEFAULT: 'var(--border)',
          strong: 'var(--border-strong)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          muted: 'var(--ink-muted)',
        },
        fabric: {
          50: 'var(--fabric-50)',
          500: 'var(--fabric-500)',
          700: 'var(--fabric-700)',
        },
        production: {
          50: 'var(--production-50)',
          200: 'var(--production-200)',
          500: 'var(--production-500)',
          700: 'var(--production-700)',
        },
        brand: {
          DEFAULT: 'var(--brand)',
          hover: 'var(--brand-hover)',
        },
        sidebar: {
          DEFAULT: 'var(--sidebar)',
          ink: 'var(--sidebar-ink)',
          muted: 'var(--sidebar-muted)',
          active: 'var(--sidebar-active)',
        },
        success: { DEFAULT: 'var(--success)', 50: 'var(--success-50)' },
        warning: { DEFAULT: 'var(--warning)', 50: 'var(--warning-50)' },
        danger: { DEFAULT: 'var(--danger)', 50: 'var(--danger-50)', hover: 'var(--danger-hover)' },
        scrim: 'var(--scrim)',
        toast: 'var(--toast)',
      },
      fontFamily: {
        // --font-hindi points at the Devanagari font only while Hindi is on (see globals.css).
        sans: ['var(--font-inter)', 'var(--font-hindi)', 'system-ui', 'sans-serif'],
        // Always Devanagari, e.g. the हिंदी label in the language toggle while the app is in English.
        devanagari: ['var(--font-devanagari)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        display: ['28px', { lineHeight: '34px', fontWeight: '600', letterSpacing: '-0.02em' }],
        numeral: ['28px', { lineHeight: '32px', fontWeight: '600' }],
        title: ['18px', { lineHeight: '26px', fontWeight: '600' }],
        heading: ['15px', { lineHeight: '22px', fontWeight: '600' }],
        body: ['14px', { lineHeight: '20px' }],
        label: ['13px', { lineHeight: '18px', fontWeight: '500' }],
        caption: ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '14px',
        pill: '999px',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        overlay: 'var(--shadow-overlay)',
      },
      width: {
        sidebar: '232px',
        drawer: '460px',
      },
      padding: {
        sidebar: '232px',
      },
      keyframes: {
        highlight: {
          '0%, 40%': { backgroundColor: 'var(--fabric-50)' },
          '100%': { backgroundColor: 'transparent' },
        },
        'slide-in': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'toast-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        highlight: 'highlight 2.4s ease-out forwards',
        'slide-in': 'slide-in 200ms ease-out',
        'fade-in': 'fade-in 150ms ease-out',
        'toast-in': 'toast-in 180ms ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
