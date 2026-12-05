'use client';

import { useEffect } from 'react';

/**
 * ヒーローのパララックス（PC のみ）は CSS のスクロール連動アニメーション
 * （globals.css の .hero-parallax）で描画スレッド上で動かしている。
 * それに未対応のブラウザだけ、同じ動きをスクロールイベントで再現する
 * （視差効果を減らす設定ではフェードアウトだけ）。
 */
export default function HeroParallaxFallback() {
  useEffect(() => {
    if (typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: view()')) return;

    const section = document.getElementById('top');
    const target = section?.querySelector<HTMLElement>('.hero-parallax');
    if (!section || !target) return;

    const desktop = window.matchMedia('(min-width: 1024px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    const update = () => {
      frame = 0;
      if (!desktop.matches) {
        target.style.transform = '';
        target.style.opacity = '';
        target.style.willChange = '';
        return;
      }
      const height = section.offsetHeight || 1;
      const top = section.getBoundingClientRect().top + window.scrollY;
      const progress = Math.min(1, Math.max(0, (window.scrollY - top) / height));
      const fadeOnly = reduce.matches;
      target.style.willChange = fadeOnly ? 'opacity' : 'transform, opacity';
      target.style.transform = fadeOnly ? '' : `translateY(${progress * 200}px) scale(${1 + progress * 0.15})`;
      target.style.opacity = String(Math.min(1, Math.max(0, 1 - progress / 0.8)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // Safari 13 以前の MediaQueryList には addEventListener が無い
    for (const mq of [desktop, reduce]) {
      if (mq.addEventListener) mq.addEventListener('change', schedule);
      else mq.addListener(schedule);
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      for (const mq of [desktop, reduce]) {
        if (mq.removeEventListener) mq.removeEventListener('change', schedule);
        else mq.removeListener(schedule);
      }
      target.style.transform = '';
      target.style.opacity = '';
      target.style.willChange = '';
    };
  }, []);

  return null;
}
