import type { CSSProperties } from 'react';

/** 下から浮き上がる距離（px）。globals.css に同じ距離のキーフレーム（reveal-10 など）がある */
type RevealDistance = 10 | 30 | 40 | 50 | 60;

type RevealOptions = {
  /** 下から浮き上がる距離（px） */
  y?: RevealDistance;
  /** 再生時間（秒） */
  duration?: number;
  /** 開始までの待ち時間（秒） */
  delay?: number;
  /** 画面のどこまで入ったら再生するか（IntersectionObserver の rootMargin。例: '-100px'） */
  margin?: string;
};

/**
 * スクロールして画面に入ったときにフェードインさせる要素に付ける属性。
 *
 * 動き自体は globals.css の [data-reveal] の CSS アニメーション
 * （transform / opacity のみ）で再生されるため、ブラウザの描画スレッドで
 * 滑らかに動く。画面に入ったかどうかの判定だけを RevealObserver が行う。
 *
 * 例: <div {...reveal({ delay: 0.2, margin: '-100px' })} className="...">
 */
export function reveal({ y = 40, duration = 0.8, delay = 0, margin }: RevealOptions = {}) {
  const style: Record<string, string> = {};
  if (duration !== 0.8) style['--reveal-duration'] = `${duration}s`;
  if (delay > 0) style['--reveal-delay'] = `${Number(delay.toFixed(3))}s`;

  return {
    // 距離はキーフレームの選択に使う（40px は既定のため空）
    'data-reveal': y === 40 ? '' : String(y),
    ...(margin ? { 'data-reveal-margin': margin } : {}),
    style: style as CSSProperties,
  };
}
