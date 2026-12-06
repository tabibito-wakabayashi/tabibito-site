'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import Image from 'next/image';
import { NAV } from '../lib/nav';

/** メニュー項目が時間差で入ってくるときの開始時刻 */
function menuDelay(seconds: number) {
  return { '--menu-delay': `${Number(seconds.toFixed(2))}s` } as CSSProperties;
}

/**
 * メニューの開閉ボタンのアイコン（線で描く 20px の SVG）。
 * 以前使っていた lucide-react の Menu / X と同じ SVG を出す（class 名も同じ）。
 * アイコン 2 つのためにパッケージを読み込まないよう、ここに直接書いている。
 */
function LineIcon({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`lucide lucide-${name}`}
    >
      {children}
    </svg>
  );
}

/** 三本線（メニューを開く） */
function MenuIcon() {
  return (
    <LineIcon name="menu">
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </LineIcon>
  );
}

/** ×（メニューを閉じる） */
function CloseIcon() {
  return (
    <LineIcon name="x">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </LineIcon>
  );
}

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // メニューは初めて開くときに DOM に追加する（それまではページの HTML に含めない）
  const [menuMounted, setMenuMounted] = useState(false);
  const openWhenMounted = useRef(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  const openMenu = () => {
    if (menuMounted) {
      setOpen(true);
    } else {
      openWhenMounted.current = true;
      setMenuMounted(true);
    }
  };

  // 初めて開くときは、閉じた状態を一度確定させてから開く（そうしないと開くアニメーションが再生されない）
  useLayoutEffect(() => {
    if (!menuMounted || !openWhenMounted.current) return;
    openWhenMounted.current = false;
    overlayRef.current?.getBoundingClientRect();
    setOpen(true);
  }, [menuMounted]);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setScrolled(window.scrollY > 40);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // メニュー表示中は背面のスクロールを止める
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {/* .intro-header: 読み込み時に上からフェードイン（globals.css） */}
      <header
        className={`intro-header fixed top-0 left-0 right-0 z-50 py-4 transition-[background-color,box-shadow,padding] duration-300 ${
          scrolled
            ? 'bg-white/95 shadow-sm lg:pt-3 lg:pb-6 lg:backdrop-blur-lg lg:bg-white/90'
            : 'bg-transparent lg:pt-5 lg:pb-8'
        }`}
      >
        <div className="section-container flex items-center justify-between">
          <a href="/" className="flex items-center gap-2 group">
            <Image
              src="/images/logo-horizontal.png"
              alt="株式会社たびびと"
              width={160}
              height={44}
              className="h-8 md:h-10 w-auto transition-transform group-hover:scale-105"
              priority
            />
          </a>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group relative px-4 py-2 text-sm font-bold text-brand-ink"
              >
                <span className="block font-en tracking-widest">{item.label}</span>
                <span className="absolute left-1/2 -translate-x-1/2 top-full mt-0.5 text-[10px] text-brand-sky opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {item.jp}
                </span>
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[2px] w-0 bg-brand-sunset group-hover:w-4/5 transition-all duration-300" />
              </a>
            ))}
            <a href="/#contact" className="btn-primary ml-4 !py-3 !px-6 text-sm">
              CONTACT
              <span className="text-base leading-none">→</span>
            </a>
          </nav>

          <button
            onClick={openMenu}
            className="lg:hidden w-11 h-11 rounded-full bg-brand-ink text-white flex items-center justify-center"
            aria-label="メニューを開く"
            aria-expanded={open}
          >
            <MenuIcon />
          </button>
        </div>
      </header>

      {/* モバイルメニュー: 初めて開いた後は置いたままにし、開閉は CSS のトランジションで行う（globals.css の .menu-*） */}
      {menuMounted && (
        <div
          ref={overlayRef}
          className={`menu-overlay fixed inset-0 z-[60] lg:hidden${open ? ' is-open' : ''}`}
        >
          <div className="menu-panel absolute inset-0 bg-gradient-to-br from-brand-sky via-brand-sky-dark to-brand-sunset text-white p-8 flex flex-col">
            <div className="flex items-center justify-between">
              <span className="font-en tracking-[0.3em] text-sm">MENU</span>
              <button
                onClick={() => setOpen(false)}
                className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center"
                aria-label="メニューを閉じる"
              >
                <CloseIcon />
              </button>
            </div>

            <nav className="flex-1 flex flex-col justify-center gap-2">
              {NAV.map((item, i) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="menu-item border-b border-white/20 py-5 flex items-baseline gap-4"
                  style={menuDelay(0.1 + i * 0.08)}
                >
                  <span className="font-en text-3xl font-bold">{item.label}</span>
                  <span className="text-xs text-white/70">{item.jp}</span>
                </a>
              ))}
            </nav>

            <a
              href="/#contact"
              onClick={() => setOpen(false)}
              className="menu-item menu-item--up inline-flex items-center justify-center gap-2 w-full py-5 bg-white text-brand-ink rounded-full font-bold"
              style={menuDelay(0.5)}
            >
              CONTACT
              <span>→</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
