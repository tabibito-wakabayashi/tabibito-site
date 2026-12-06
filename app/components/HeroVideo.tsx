'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import HeroParallaxFallback from './HeroParallaxFallback';

/**
 * スマホの縦向きでは、人物の周りを縦長に切り抜いた動画・静止画を使う（globals.css の .hero-frame と同じ条件）。
 * タブレットの縦向きは枠が正方形に近いので、横長のほうが人物の大きさがちょうどよい。
 */
const PORTRAIT = '(max-aspect-ratio: 2/3)';

/**
 * トップのヒーロー（動画素材「HP動画_1」）。見た目は globals.css の「ヒーローの動画」。
 *
 * - 動画は画面に固定し、見出しと次のセクション（白い背景）がその上を流れていく。
 * - 動画は約 6 秒・音声なし。最後と最初を重ねてつないであり、ループの継ぎ目が出ない
 *   （public/videos/。PC 用 1920×1080 と、スマホ用に人物の周りを切り抜いた 720×1080）。
 * - 開幕（<html> の .intro）に合わせて再生を始める。それまでと、自動再生できないとき
 *   （iPhone の省電力モードなど）は、動画の最初の場面の静止画を見せる。
 * - 画面から外れたら止めて描画もやめる。「視差効果を減らす」設定では再生しない（ボタンで再生できる）。
 */
export default function HeroVideo({ children }: { children: ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const startedRef = useRef(false);
  const inViewRef = useRef(true);

  useEffect(() => {
    const video = videoRef.current;
    const media = mediaRef.current;
    const section = sectionRef.current;
    if (!video || !media || !section) return;

    // iOS で自動再生させるには、再生前に消音になっている必要がある
    video.muted = true;
    video.defaultMuted = true;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pausedRef.current = true;
      setPaused(true);
    }

    const tryPlay = () => {
      if (!startedRef.current || pausedRef.current || !inViewRef.current) return;
      video.play().catch((error: unknown) => {
        // 自動再生できない環境では静止画のまま。ボタンを「再生」にして、押せば再生できるようにする
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          pausedRef.current = true;
          setPaused(true);
        }
      });
    };

    // 開幕のアニメーション（<html> の .intro）と同時に再生を始める
    const html = document.documentElement;
    const startWithIntro = () => {
      if (startedRef.current) return;
      if (html.classList.contains('intro') || !html.classList.contains('js')) {
        startedRef.current = true;
        tryPlay();
      }
    };
    const classWatcher = new MutationObserver(startWithIntro);
    classWatcher.observe(html, { attributes: true, attributeFilter: ['class'] });
    startWithIntro();

    // 画面から外れたら止めて、描画もやめる（電池と通信の節約）。少し手前で戻す
    const viewWatcher = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          delete media.dataset.offscreen;
          tryPlay();
        } else {
          media.dataset.offscreen = '';
          video.pause();
        }
      },
      { rootMargin: '120px 0px' },
    );
    viewWatcher.observe(section);

    // 画面の向きが変わったら、合う方の動画を読み直す
    const portrait = window.matchMedia(PORTRAIT);
    const onOrientation = () => {
      setReady(false);
      video.load();
      tryPlay();
    };
    portrait.addEventListener?.('change', onOrientation);

    const onPlaying = () => setReady(true);
    video.addEventListener('playing', onPlaying);

    return () => {
      classWatcher.disconnect();
      viewWatcher.disconnect();
      portrait.removeEventListener?.('change', onOrientation);
      video.removeEventListener('playing', onPlaying);
    };
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    if (next) {
      video.pause();
    } else {
      startedRef.current = true;
      video.play().catch(() => {});
    }
  };

  return (
    <div className="hero-root">
      {/* 画面に固定した動画。.intro-visual: 開幕でふわっと現れる（globals.css） */}
      <div ref={mediaRef} className="hero-media intro-visual" aria-hidden="true">
        <div className="hero-frame">
          {/* 静止画（動画の最初の場面）。再生が始まるまでと、自動再生できないときに見える */}
          <picture>
            <source media={PORTRAIT} srcSet="/videos/hero-sp-poster.jpg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hero-poster" src="/videos/hero-pc-poster.jpg" alt="" fetchPriority="high" />
          </picture>
          <video
            ref={videoRef}
            className={`hero-video${ready ? ' is-ready' : ''}`}
            muted
            playsInline
            loop
            preload="auto"
            tabIndex={-1}
          >
            <source src="/videos/hero-sp.mp4" type="video/mp4" media={PORTRAIT} />
            <source src="/videos/hero-pc.mp4" type="video/mp4" />
          </video>
        </div>
        {/* ロゴ・メニュー・見出しを読みやすくする白いもや */}
        <div className="hero-tint" />
        {/* スクロールするにつれて動画を白くしていく層 */}
        <div className="hero-wash" />
      </div>

      <section
        id="top"
        ref={sectionRef}
        className="hero-scroll relative z-[1] min-h-screen min-h-[100svh] flex flex-col justify-end lg:justify-center pt-24 pb-14 lg:pb-16 overflow-hidden"
      >
        <div aria-hidden="true" className="hero-fade" />

        {/* .hero-parallax: PC ではスクロールに合わせて沈み込みながらフェードアウト（globals.css） */}
        <div className="hero-parallax section-container relative z-10 w-full">{children}</div>

        {/* PC: 左下の「SCROLL」 */}
        <div aria-hidden="true" className="hero-scroll-cue hidden lg:flex">
          <span className="hero-scroll-cue-label font-en">SCROLL</span>
          <span className="hero-scroll-cue-line" />
        </div>

        <button
          type="button"
          onClick={togglePlayback}
          className="hero-ctrl"
          aria-label={paused ? '背景の動画を再生する' : '背景の動画を一時停止する'}
        >
          {paused ? <Play size={15} strokeWidth={2.4} /> : <Pause size={15} strokeWidth={2.4} />}
        </button>

        <HeroParallaxFallback />
      </section>
    </div>
  );
}
