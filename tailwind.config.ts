import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}'],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      colors: {
        brand: {
          white: '#FFFFFF',
          sky: '#5BA5CB',
          'sky-light': '#8EC6E0',
          'sky-dark': '#3D87AB',
          sunset: '#D8794B',
          'sunset-light': '#E89670',
          'sunset-dark': '#B55F33',
          ink: '#1A2B3A',
          cream: '#FBF7F2',
          mist: '#F3F7FA',
        },
      },
      fontFamily: {
        sans: ['var(--font-noto-sans-jp)', 'system-ui', 'sans-serif'],
        display: ['var(--font-zen-kaku)', 'var(--font-noto-sans-jp)', 'sans-serif'],
        en: ['var(--font-space-grotesk)', 'sans-serif'],
      },
      animation: {
        // 常時ループする装飾（PC のみ・lg:motion-safe: で使用）。transform だけを動かす
        'spin-40': 'spin 40s linear infinite',
        'spin-40-reverse': 'spin 40s linear infinite reverse',
        'contact-blob-a': 'contact-blob-a 14s ease-in-out infinite',
        'contact-blob-b': 'contact-blob-b 16s ease-in-out infinite',
      },
      keyframes: {
        'contact-blob-a': {
          '0%, 100%': { transform: 'translateX(0) scale(1)' },
          '50%': { transform: 'translateX(40px) scale(1.2)' },
        },
        'contact-blob-b': {
          '0%, 100%': { transform: 'translateX(0) scale(1)' },
          '50%': { transform: 'translateX(-40px) scale(1.15)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
