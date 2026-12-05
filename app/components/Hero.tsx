import type { CSSProperties } from 'react';
import HeroSlideshow from './HeroSlideshow';
import HeroParallaxFallback from './HeroParallaxFallback';

const VISUAL_CLIP = 'polygon(38% 0, 100% 0, 100% 62%, 62% 100%, 0 100%, 0 38%)';

/** 1 文字ずつ時間差で入ってくる見出しの、各文字の開始時刻 */
function charDelay(delay: number) {
  return { '--intro-delay': `${Number(delay.toFixed(2))}s` } as CSSProperties;
}

/**
 * 見出しの手書きフォント（851手書き雑フォント）は “ ” が全角幅の真ん中にあり、
 * 前後が大きく空くため、詰めて表示する
 */
const QUOTE_SPACING: Record<string, CSSProperties> = {
  '“': { marginLeft: '-0.3em', marginRight: '-0.3em' },
  '”': { marginLeft: '-0.3em', marginRight: '-0.25em' },
};

export default function Hero() {
  const title1 = '“らしさ”が'.split('');
  const title2 = '輝く世界を。'.split('');

  return (
    <section
      id="top"
      className="hero-scroll relative min-h-screen min-h-[100svh] pt-24 pb-16 flex items-center overflow-hidden bg-gradient-to-br from-brand-mist via-white to-[#FFEEE2]"
    >
      {/* Mobile: static radial gradients (no GPU blur) reproduce the blob color wash */}
      <div
        className="lg:hidden absolute inset-0 overflow-hidden pointer-events-none"
        style={{
          backgroundImage: [
            'radial-gradient(circle at 0% 0%, rgba(91, 165, 203, 0.32), transparent 55%)',
            'radial-gradient(circle at 100% 38%, rgba(216, 121, 75, 0.22), transparent 55%)',
            'radial-gradient(circle at 40% 100%, rgba(142, 198, 224, 0.38), transparent 55%)',
          ].join(', '),
        }}
      />

      {/* Desktop: soft blobs（ぼかしフィルタと同じ見た目のグラデーション。毎フレームの再計算が不要） */}
      <div className="hidden lg:block absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-[520px] h-[520px]">
          <div className="absolute -inset-[237px] blob-hero-sky" />
        </div>
        <div className="absolute top-1/3 -right-40 w-[620px] h-[620px]">
          <div className="absolute -inset-[237px] blob-hero-sunset" />
        </div>
        <div className="absolute -bottom-40 left-1/3 w-[480px] h-[480px]">
          <div className="absolute -inset-[237px] blob-hero-sky-light" />
        </div>
      </div>

      {/* Grid pattern overlay — desktop only */}
      <div className="hidden lg:block absolute inset-0 bg-grid opacity-40 pointer-events-none" />

      {/* .hero-parallax: PC ではスクロールに合わせて沈み込みながらフェードアウト（globals.css） */}
      <div className="hero-parallax section-container relative z-10 w-full">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 min-w-0">
            <h1 className="font-hand font-normal tracking-tight leading-[1.1] pb-2">
              <div className="text-[clamp(2rem,11.5vw,5rem)] md:text-[clamp(3.5rem,8vw,5.25rem)] lg:text-[clamp(3.5rem,6vw,5.25rem)] flex flex-nowrap whitespace-nowrap">
                {title1.map((char, i) => (
                  <span
                    key={`t1-${i}`}
                    className="intro-char inline-block text-brand-ink"
                    style={{ ...charDelay(0.1 + i * 0.06), ...QUOTE_SPACING[char] }}
                  >
                    {char}
                  </span>
                ))}
              </div>
              <div className="text-[clamp(2rem,11.5vw,5rem)] md:text-[clamp(3.5rem,8vw,5.25rem)] lg:text-[clamp(3.5rem,6vw,5.25rem)] flex flex-nowrap pl-[1.2em] md:pl-[1.5em] whitespace-nowrap">
                {title2.map((char, i) => (
                  <span
                    key={`t2-${i}`}
                    className="intro-char intro-char--r inline-block bg-gradient-to-br from-brand-sky to-brand-sunset bg-clip-text text-transparent"
                    style={charDelay(0.55 + i * 0.06)}
                  >
                    {char}
                  </span>
                ))}
              </div>
            </h1>
          </div>

          {/* Right visual */}
          <div className="intro-visual lg:col-span-5 relative">
            <div className="relative aspect-[4/5] max-w-md mx-auto lg:motion-safe:animate-hero-float">
              {/* 影は中身が変わらない別レイヤーに分け、写真の切り替え中に影を計算し直さないようにする */}
              <div
                aria-hidden="true"
                className="absolute inset-0 [filter:drop-shadow(0_15px_20px_rgb(26_43_58_/_0.18))] lg:[filter:drop-shadow(0_25px_40px_rgb(26_43_58_/_0.25))]"
              >
                <div className="absolute inset-0 bg-brand-mist" style={{ clipPath: VISUAL_CLIP }} />
              </div>
              <div
                className="absolute inset-0 overflow-hidden bg-brand-mist"
                style={{ clipPath: VISUAL_CLIP }}
              >
                <HeroSlideshow />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/40 via-transparent to-transparent" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <HeroParallaxFallback />
    </section>
  );
}
