import type { CSSProperties } from 'react';
import { HANDWRITING_GLYPHS } from './heroHandwritingData';

/**
 * トップの見出し「“らしさ”が輝く世界を。」。開幕で 1 文字ずつ、書き順どおりに手で書いていく。
 *
 * 文字は 851手書き雑フォントの形を SVG にしたもの（scripts/hero-handwriting/build.py）。
 * 太いペンの線（書く線）を文字の形で切り抜き、その線を 1 画ずつ伸ばしていくと、
 * 文字が書き順どおりに書かれていくように見える（動きは globals.css の .hand-stroke）。
 * フォントを読み込まないので、開幕でフォントを待つ必要もない。
 */

const LINES = ['“らしさ”が', '輝く世界を。'] as const;

/** ペンの太さ（フォントの単位。1 文字の幅 = 1024）。文字の線（約 55）より太くし、文字の形で切り抜く */
const PEN_WIDTH = 100;

/* --- 書く速さ（秒） ---------------------------------------------------- */
/** 書き始め */
const START = 0.1;
/** ペンの速さ（フォントの単位 / 秒） */
const PEN_SPEED = 16000;
/** 1 画ごとに足す時間（短い画も一瞬で終わらないように） */
const STROKE_BASE = 0.02;
/** 画と画のあいだ（ペンを持ち上げる間） */
const STROKE_GAP = 0.015;
/** 文字と文字のあいだ */
const CHAR_GAP = 0.03;

/* --- 文字の並べ方（以前のテキスト表示と同じ見た目になるように） -------- */
/** 行の高さ（em）。アセント〜ディセントの 1em を真ん中に置く */
const LINE_HEIGHT = 1.1;
/**
 * 字間。以前は見出し（<h1>、文字サイズ 16px）に tracking-tight（-0.025em）を付けていたため、
 * 文字の大きさによらず 1 文字ごとに -0.4px 詰まっていた
 */
const LETTER_SPACING = '-0.4px';
/** “ ” は全角幅の真ん中にあり前後が大きく空くため、詰める（em） */
const QUOTE_MARGIN: Record<string, [number, number]> = {
  '“': [-0.3, -0.3],
  '”': [-0.3, -0.25],
};

const EM = 1024;
const VIEW_TOP = (-(LINE_HEIGHT - 1) / 2) * EM;
const VIEW_HEIGHT = LINE_HEIGHT * EM;
const VIEW_BOX = `0 ${VIEW_TOP} ${EM} ${VIEW_HEIGHT}`;

/**
 * 2 行目の色。1 文字の箱（幅 1em × 行の高さ）の左上 → 右下へ、水色 → オレンジのグラデーション。
 * 水色は、背景の動画の空に溶けないよう濃い水色（brand-sky-dark）にしている。
 */
const SKY = '#3D87AB';
const SUNSET = '#D8794B';
const GRADIENT = (() => {
  const w = EM;
  const h = VIEW_HEIGHT;
  const d = w * w + h * h;
  return { x1: 0, y1: VIEW_TOP, x2: (2 * w * h * h) / d, y2: VIEW_TOP + (2 * w * w * h) / d };
})();

function seconds(value: number) {
  return `${Number(value.toFixed(3))}s`;
}

/** 書き順どおりに、各画の書き始めと書く時間を決める */
function schedule() {
  let t = START;
  return LINES.map((line, row) =>
    Array.from(line).map((char, col) => {
      const glyph = HANDWRITING_GLYPHS[char];
      if (row + col > 0) t += CHAR_GAP - STROKE_GAP;
      const strokes = glyph.strokes.map((stroke) => {
        const duration = STROKE_BASE + stroke.length / PEN_SPEED;
        const timing = {
          d: stroke.d,
          style: {
            '--hand-delay': seconds(t),
            '--hand-dur': seconds(duration),
          } as CSSProperties,
        };
        t += duration + STROKE_GAP;
        return timing;
      });
      return { char, outline: glyph.outline, strokes };
    }),
  );
}

const TITLE = schedule();

export default function HeroTitle() {
  return (
    <h1 className="pb-2">
      <span className="sr-only">{LINES.join('')}</span>
      {TITLE.map((line, row) => (
        <span
          key={row}
          aria-hidden="true"
          // PC は背景の動画の人物の顔にかからない大きさ（最大 76px）
          className={
            'text-[clamp(2rem,11.5vw,5rem)] md:text-[clamp(3.5rem,8vw,5.25rem)] lg:text-[clamp(3.5rem,5.2vw,4.75rem)] flex flex-nowrap' +
            (row === 1 ? ' pl-[1.2em] md:pl-[1.5em]' : '')
          }
        >
          {line.map(({ char, outline, strokes }, col) => {
            const id = `hero-hand-${row}-${col}`;
            const [marginLeft, marginRight] = QUOTE_MARGIN[char] ?? [0, 0];
            const ink = row === 0 ? 'currentColor' : `url(#${id}-ink)`;
            return (
              <svg
                key={col}
                viewBox={VIEW_BOX}
                className={`block shrink-0 overflow-visible${row === 0 ? ' text-brand-ink' : ''}`}
                style={{
                  width: '1em',
                  height: `${LINE_HEIGHT}em`,
                  marginLeft: `${marginLeft}em`,
                  marginRight: `calc(${marginRight}em + ${LETTER_SPACING})`,
                }}
              >
                <defs>
                  <clipPath id={`${id}-clip`}>
                    <path d={outline} />
                  </clipPath>
                  {row === 1 && (
                    <linearGradient id={`${id}-ink`} gradientUnits="userSpaceOnUse" {...GRADIENT}>
                      <stop offset="0" stopColor={SKY} />
                      <stop offset="1" stopColor={SUNSET} />
                    </linearGradient>
                  )}
                </defs>
                <g
                  clipPath={`url(#${id}-clip)`}
                  fill="none"
                  stroke={ink}
                  strokeWidth={PEN_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {strokes.map((stroke, i) => (
                    <path key={i} className="hand-stroke" d={stroke.d} pathLength={1} style={stroke.style} />
                  ))}
                </g>
              </svg>
            );
          })}
        </span>
      ))}
    </h1>
  );
}
