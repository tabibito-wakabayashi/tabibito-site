'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import HeroParallaxFallback from './HeroParallaxFallback';

/**
 * スマホの縦向きでは、人物の周りを縦長に切り抜いた動画・静止画を使う（globals.css の .hero-frame と同じ条件）。
 * タブレットの縦向きは枠が正方形に近いので、横長のほうが人物の大きさがちょうどよい。
 */
const PORTRAIT = '(max-aspect-ratio: 2/3)';

/** sp: スマホの縦向き用（PORTRAIT）/ pc: それ以外 */
type Kind = 'sp' | 'pc';
const currentKind = (): Kind => (window.matchMedia(PORTRAIT).matches ? 'sp' : 'pc');

/** 動画のファイル（public/videos/） */
const videoSrc = (kind: Kind) => `/videos/hero-${kind}.mp4`;

/**
 * 自動再生できず、動画を画像としても動かせないブラウザで、① の静止画（hero-*-poster.jpg）の上へ重ねて切り替える
 * ② ③ の場面の静止画（scripts/hero-video/build.sh の STILLS で動画から書き出したもの）。
 */
const STILLS = [2, 3];
const stillSrc = (kind: Kind, scene: number) => `/videos/hero-${kind}-poster-${scene}.jpg`;

/**
 * ヒーローの高さを、最初に測った画面の高さ（px）に固定する（globals.css の --hero-svh / --hero-lvh）。
 *
 * Instagram などのアプリ内ブラウザでは、スクロールで上のバーが縮むと画面そのものが伸び、
 * 画面の高さの単位（vh・svh・lvh）もすべて一緒に変わる。動画の枠の高さを画面の高さで決めていると、
 * バーが縮む間に枠が少しずつ伸び、動画が少し拡大されてカクつく（下のページも押し下げられる）。
 * そこで高さは最初に測った値のまま変えず、横幅が変わったとき（画面の回転など）だけ測り直す。
 * Safari などは svh・lvh がもともと変わらないので、測った値は CSS の 100svh・100lvh と同じになる。
 * マウスで操作する PC にはバーの伸び縮みがないので、ウィンドウの大きさが変わるたびに測り直す。
 */
function lockHeroHeight(root: HTMLElement) {
  const html = document.documentElement;
  const mouse = window.matchMedia('(pointer: fine)');
  let width = -1;

  const measure = () => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;top:0;left:0;width:1px;visibility:hidden;pointer-events:none';
    root.appendChild(probe);
    // svh: バーが出ているときの高さ / lvh: バーが隠れたときの高さ（単位に未対応のブラウザは今の高さ）
    const read = (height: string) => {
      probe.style.height = height;
      return probe.style.height ? probe.getBoundingClientRect().height : window.innerHeight;
    };
    root.style.setProperty('--hero-svh', `${read('100svh')}px`);
    root.style.setProperty('--hero-lvh', `${read('100lvh')}px`);
    probe.remove();
  };

  const onResize = () => {
    // 横幅が同じなら、バーの伸び縮みによる高さだけの変化なので測り直さない
    if (html.clientWidth === width && !mouse.matches) return;
    width = html.clientWidth;
    measure();
  };
  onResize();
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}

/**
 * トップのヒーロー（動画素材「トップページ①」「トップページ②」「トップページ③」）。見た目は globals.css の「ヒーローの動画」。
 *
 * - 動画は画面に固定し、見出しと次のセクション（白い背景）がその上を流れていく。
 * - 3 本の素材を 3 秒ずつ順につないだ 1 本の動画（9 秒・音声なし）。次の場面へは 0.5 秒かけて重ねながら切り替わり、
 *   最後の場面から最初の場面へも同じようにつないであるので、ループの継ぎ目が出ない
 *   （public/videos/。PC 用 2560×1440 と、スマホ用に人物の周りを切り抜いた 1080×1620。30 fps。
 *   作り方は scripts/hero-video/README.md）。
 * - 開幕（<html> の .intro）に合わせて再生を始める。それまでは、動画の最初の場面（①）の静止画を見せる。
 * - 自動再生できないとき（iPhone・Mac の省電力モードや、動画の自動再生を許さないアプリ内ブラウザ）は、動画の読み込みをやめ、
 *   同じ動画を画像（<img>）として読み込み、① の静止画の上に重ねて動かす（Safari と、iPhone の LINE などのアプリ内ブラウザ）。
 *   動画を画像として動かせないブラウザ（Chrome・Firefox など）では、①②③ の静止画を動画と同じ間合い
 *   （3 秒ごと、0.5 秒かけて重ねる）で切り替える。
 * - 画面から外れたら止めて描画もやめる。「視差効果を減らす」設定では再生しない（① の静止画のまま）。
 * - 一時停止／再生ボタンは置かない。
 * - 高さは最初に測った画面の高さに固定し、スクロール中に伸び縮みさせない（lockHeroHeight）。
 */
export default function HeroVideo({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  // 自動再生できないときの代わり（読み込み終えたら出す）。motion: 同じ動画を画像として動かす / stills: ①②③ の静止画を切り替える。
  // kind: 画面の向きに合う方。ファイルはここで選ぶ（後から差し込む <picture> は、向きで選ぶ前に PC 用まで読み込んでしまうため）
  const [fallback, setFallback] = useState<{ type: 'motion' | 'stills'; kind: Kind } | null>(null);
  // 再生しないと決まったら true（「視差効果を減らす」設定、または自動再生できない環境）
  const pausedRef = useRef(false);
  const startedRef = useRef(false);
  const inViewRef = useRef(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return lockHeroHeight(root);
  }, []);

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
    }

    // 自動再生できないときは、動画の読み込みをやめ、代わりのものを ① の静止画の上に重ねる。
    // どちらも、画面の向きに合う方を読み込んで展開し終えてから出す（途中で止まったり、ぱっと現れたりしないように）。
    // どちらも用意できなければ ① のまま。
    // 1. 同じ動画を <img> で読み込んで動かす（globals.css の .hero-motion）。Safari と iPhone のアプリ内ブラウザ（LINE など。
    //    どれも Safari と同じ WebKit）は、mp4 を画像として、GIF のように音なしで繰り返し動かせる。画像の扱いなので、
    //    省電力モードやアプリの設定で動画の自動再生が止められていても動く。画面から外れて描かれない間はブラウザが止めておく
    // 2. mp4 を画像として読めないブラウザ（Chrome・Firefox など）は、② ③ の静止画を切り替える（globals.css の .hero-still）
    let gaveUp = false;
    let motionFailed = false;
    let latest = 0;
    const showFallback = () => {
      const kind = currentKind();
      const request = ++latest;
      // 用意している間に画面の向きが変わったら、古い向きの方は出さない
      const show = (type: 'motion' | 'stills') => request === latest && setFallback({ type, kind });
      const prepare = (src: string) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      };
      const showStills = () =>
        Promise.all(STILLS.map((scene) => prepare(stillSrc(kind, scene)))).then(
          () => show('stills'),
          () => {},
        );
      if (motionFailed) {
        showStills();
        return;
      }
      prepare(videoSrc(kind)).then(
        () => show('motion'),
        () => {
          motionFailed = true;
          showStills();
        },
      );
    };
    const giveUp = () => {
      if (gaveUp) return;
      gaveUp = true;
      // src を空にすると <source> より優先されて何も読み込まなくなり、読みかけの動画の通信も止まる
      video.setAttribute('src', '');
      showFallback();
    };

    const tryPlay = () => {
      if (!startedRef.current || pausedRef.current || !inViewRef.current) return;
      video.play().catch((error: unknown) => {
        // 自動再生を許されない（省電力モードなど）か、再生できる動画がない。何度も再生を試さず、代わりのものに切り替える
        if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'NotSupportedError')) {
          pausedRef.current = true;
          giveUp();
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
      if (pausedRef.current) {
        // 再生しないと決まっていれば動画は読み直さない。自動再生できずに代わりのものを出しているときは、向きに合う方に替える
        if (gaveUp) showFallback();
        return;
      }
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

  return (
    <div ref={rootRef} className="hero-root">
      {/* 画面に固定した動画。.intro-visual: 開幕でふわっと現れる（globals.css） */}
      <div ref={mediaRef} className="hero-media intro-visual" aria-hidden="true">
        <div className="hero-frame">
          {/* 静止画（動画の最初の場面）。再生が始まるまでと、自動再生できないときに見える */}
          <picture>
            <source media={PORTRAIT} srcSet="/videos/hero-sp-poster.jpg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hero-poster" src="/videos/hero-pc-poster.jpg" alt="" fetchPriority="high" />
          </picture>
          {/* 自動再生できないときの代わり（① の上に重ねる）。Safari・iPhone のアプリ内ブラウザでは、同じ動画を画像として動かす */}
          {fallback?.type === 'motion' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="hero-motion" src={videoSrc(fallback.kind)} alt="" />
          )}
          {/* 動画を画像として動かせないブラウザでは、② ③ の静止画を切り替える */}
          {fallback?.type === 'stills' &&
            STILLS.map((scene) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={scene} className={`hero-still hero-still-${scene}`} src={stillSrc(fallback.kind, scene)} alt="" />
            ))}
          <video
            ref={videoRef}
            className={`hero-video${ready ? ' is-ready' : ''}`}
            muted
            playsInline
            loop
            preload="auto"
            tabIndex={-1}
          >
            <source src={videoSrc('sp')} type="video/mp4" media={PORTRAIT} />
            <source src={videoSrc('pc')} type="video/mp4" />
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
        className="hero-scroll relative z-[1] flex flex-col justify-end lg:justify-center pt-24 pb-14 lg:pb-16 overflow-hidden"
      >
        <div aria-hidden="true" className="hero-fade" />

        {/* .hero-parallax: PC ではスクロールに合わせて沈み込みながらフェードアウト（globals.css） */}
        <div className="hero-parallax section-container relative z-10 w-full">{children}</div>

        {/* PC: 左下の「SCROLL」 */}
        <div aria-hidden="true" className="hero-scroll-cue hidden lg:flex">
          <span className="hero-scroll-cue-label font-en">SCROLL</span>
          <span className="hero-scroll-cue-line" />
        </div>

        <HeroParallaxFallback />
      </section>
    </div>
  );
}
