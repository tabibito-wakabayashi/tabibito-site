'use client';

import { useEffect } from 'react';

declare global {
  interface Window {
    __revealReady?: boolean;
  }
}

/** 最初に表示した要素が、この時間がたっても透明のままなら異常とみなす */
const CHECK_AFTER_MS = 3000;

/** タブが表示されている状態で一定時間たってから fn を呼ぶ（裏のタブではアニメーションが進まないため） */
function afterVisibleDelay(fn: () => void, isCancelled: () => boolean) {
  const run = () =>
    setTimeout(() => {
      if (isCancelled()) return;
      if (document.hidden) afterVisibleDelay(fn, isCancelled);
      else fn();
    }, CHECK_AFTER_MS);
  if (!document.hidden) {
    run();
    return;
  }
  const onChange = () => {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', onChange);
    run();
  };
  document.addEventListener('visibilitychange', onChange);
}

/**
 * [data-reveal] の要素が画面に入ったら .is-inview を付け、CSS アニメーションを再生させる。
 * 一度表示したら監視をやめる（従来の whileInView + once と同じ挙動）。
 * rootMargin ごとに IntersectionObserver を 1 つだけ作り、ページ全体で共有する。
 */
export default function RevealObserver() {
  useEffect(() => {
    window.__revealReady = true;

    // 読み込みが極端に遅く、安全策で .js が外された（= 最初から全部表示している）場合は何もしない
    if (!document.documentElement.classList.contains('js')) return;

    const targets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-inview)'),
    );

    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-inview'));
      return;
    }

    // 拡張機能などで CSS アニメーションが止められていると、要素が透明のまま残ってしまう。
    // 最初に表示した要素を確かめ、透明のままなら .js を外して全部そのまま表示する。
    let cancelled = false;
    let checked = false;
    const verifyShown = (el: Element) => {
      if (checked) return;
      checked = true;
      afterVisibleDelay(
        () => {
          if (parseFloat(getComputedStyle(el).opacity) < 0.5) {
            document.documentElement.classList.remove('js');
          }
        },
        () => cancelled,
      );
    };

    // 再生が終わった要素には .is-done を付け、アニメーションを外す
    // （途中で「視差効果を減らす」設定が切り替わっても、もう一度再生されないように）
    const onEnd = (event: AnimationEvent) => {
      const el = event.target as Element;
      if (el.matches?.('[data-reveal].is-inview')) el.classList.add('is-done');
    };
    document.addEventListener('animationend', onEnd, true);

    const observers = new Map<string, IntersectionObserver>();
    for (const el of targets) {
      const margin = el.dataset.revealMargin || '0px';
      let observer = observers.get(margin);
      if (!observer) {
        observer = new IntersectionObserver(
          (entries, obs) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              entry.target.classList.add('is-inview');
              obs.unobserve(entry.target);
              verifyShown(entry.target);
            }
          },
          { rootMargin: margin },
        );
        observers.set(margin, observer);
      }
      observer.observe(el);
    }

    return () => {
      cancelled = true;
      document.removeEventListener('animationend', onEnd, true);
      observers.forEach((observer) => observer.disconnect());
    };
  }, []);

  return null;
}
