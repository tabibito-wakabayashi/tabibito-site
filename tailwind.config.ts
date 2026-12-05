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
        // トップの見出しの手書きフォント（見出しの文字だけを収録。app/layout.tsx 参照）。
        // Google フォントの変数（--font-zen-kaku など）は読み込みに失敗すると空になり、
        // それを含む指定ごと無効になるため、サイト内のファイルだけに頼る
        hand: ['var(--font-tegaki-zatsu)', 'sans-serif'],
      },
      animation: {
        'marquee': 'marquee 30s linear infinite',
        'marquee-slow': 'marquee 60s linear infinite',
        'float': 'float 6s ease-in-out infinite',
        'float-delayed': 'float 8s ease-in-out infinite 1s',
        'spin-slow': 'spin 20s linear infinite',
        'gradient-x': 'gradient-x 8s ease infinite',
        'blob': 'blob 14s ease-in-out infinite',
        // 常時ループする装飾（PC のみ・lg:motion-safe: で使用）。transform だけを動かす
        'hero-float': 'hero-float 6s ease-in-out infinite',
        'spin-40': 'spin 40s linear infinite',
        'spin-40-reverse': 'spin 40s linear infinite reverse',
        'contact-blob-a': 'contact-blob-a 14s ease-in-out infinite',
        'contact-blob-b': 'contact-blob-b 16s ease-in-out infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        'gradient-x': {
          '0%, 100%': { 'background-position': '0% 50%' },
          '50%': { 'background-position': '100% 50%' },
        },
        blob: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(30px, -50px) scale(1.1)' },
          '66%': { transform: 'translate(-20px, 20px) scale(0.9)' },
        },
        'hero-float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        'contact-blob-a': {
          '0%, 100%': { transform: 'translateX(0) scale(1)' },
          '50%': { transform: 'translateX(40px) scale(1.2)' },
        },
        'contact-blob-b': {
          '0%, 100%': { transform: 'translateX(0) scale(1)' },
          '50%': { transform: 'translateX(-40px) scale(1.15)' },
        },
      },
      backgroundImage: {
        'hero-gradient': 'linear-gradient(135deg, #FFFFFF 0%, #E8F2F8 35%, #5BA5CB 70%, #D8794B 100%)',
        'sunset-gradient': 'linear-gradient(135deg, #5BA5CB 0%, #D8794B 100%)',
        'sky-gradient': 'linear-gradient(135deg, #8EC6E0 0%, #5BA5CB 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
