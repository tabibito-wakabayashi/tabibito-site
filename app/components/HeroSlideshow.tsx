'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

const HERO_IMAGES = [
  '/images/people/1.jpeg',
  '/images/people/2.jpeg',
  '/images/people/3.jpeg',
  '/images/people/4.jpeg',
  '/images/people/5.jpeg',
  '/images/people/6.jpeg',
];

/** 読み込んだ画像を先にデコードしておき、切り替わりの瞬間に処理が詰まらないようにする */
function predecode(img: HTMLImageElement) {
  if (typeof img.decode === 'function') img.decode().catch(() => {});
}

export default function HeroSlideshow() {
  const [imageIndex, setImageIndex] = useState(0);
  // Mount slideshow images progressively (current + the next preloading)
  // so the initial page load only fetches what is about to be shown.
  const [mountedCount, setMountedCount] = useState(2);

  useEffect(() => {
    const id = setInterval(() => {
      setImageIndex((prev) => (prev + 1) % HERO_IMAGES.length);
      setMountedCount((count) => Math.min(count + 1, HERO_IMAGES.length));
    }, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {HERO_IMAGES.slice(0, mountedCount).map((src, i) => (
        <div
          key={src}
          className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
          style={{ opacity: i === imageIndex ? 1 : 0 }}
        >
          <Image
            src={src}
            alt="旅をするように、SNSを届ける"
            fill
            sizes="(max-width: 1024px) 80vw, 40vw"
            className="object-cover"
            priority={i === 0}
            onLoad={(e) => predecode(e.currentTarget)}
          />
        </div>
      ))}
    </>
  );
}
