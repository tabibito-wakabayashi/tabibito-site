/**
 * ABOUT〜WORKS の背景。青・オレンジのぼかしを、
 * 4 セクションをまたぐ 1 枚の層として敷く（セクションの境目で色が途切れない）。
 * 各セクションは背景色を持たず、この層が透けて見える。
 *
 * ぼかしは .blob-hero-* / .blob-dusty-blue（ぼかしフィルタと同じ見た目のグラデーション。globals.css）を使う。
 * 静止したグラデーションなので、スクロール中の再計算は発生しない。
 */

/* ぼかしの円の大きさ（スマホ / PC）。名前は主に使う色 */
const SKY_SIZE = 'w-[280px] h-[280px] lg:w-[520px] lg:h-[520px]';
const SUNSET_SIZE = 'w-[320px] h-[320px] lg:w-[620px] lg:h-[620px]';
const SKY_LIGHT_SIZE = 'w-[260px] h-[260px] lg:w-[480px] lg:h-[480px]';
const LEFT = '-left-32 lg:-left-40';
const RIGHT = '-right-32 lg:-right-40';

const BLOBS: { className: string; tone: string; top?: string }[] = [
  // ヒーローとの境目にかかる水色のぼかし（上半分はこの層の外で切れる）
  {
    className:
      '-top-[130px] left-[calc(40%-130px)] w-[260px] h-[260px] lg:-top-[320px] lg:left-1/3 lg:w-[480px] lg:h-[480px]',
    tone: 'blob-hero-sky-light',
  },
  // PC: 境目の右上にかかるオレンジ。スマホは境目から離して置く
  { className: `top-40 lg:-top-72 ${RIGHT} ${SUNSET_SIZE}`, tone: 'blob-hero-sunset' },
  { className: `${LEFT} ${SKY_SIZE}`, tone: 'blob-hero-sky', top: '9%' },
  { className: `${RIGHT} ${SUNSET_SIZE}`, tone: 'blob-hero-sunset', top: '17%' },
  { className: `left-1/4 ${SKY_LIGHT_SIZE}`, tone: 'blob-hero-sky-light', top: '25%' },
  { className: `${LEFT} ${SKY_SIZE}`, tone: 'blob-hero-sky', top: '33%' },
  { className: `${RIGHT} ${SUNSET_SIZE}`, tone: 'blob-hero-sunset', top: '41%' },
  { className: `${LEFT} ${SKY_SIZE}`, tone: 'blob-hero-sky', top: '50%' },
  { className: `${RIGHT} ${SUNSET_SIZE}`, tone: 'blob-hero-sunset', top: '58%' },
  { className: `left-1/3 ${SKY_LIGHT_SIZE}`, tone: 'blob-hero-sky-light', top: '66%' },
  { className: `${LEFT} ${SKY_SIZE}`, tone: 'blob-hero-sky', top: '74%' },
  // 最後は下端（COMPANY との境目）にかからない位置で消えるようにする
  { className: `${RIGHT} ${SUNSET_SIZE}`, tone: 'blob-hero-sunset', top: '82%' },
  // WORKS 左下（CASE 03 の横）のくすんだ青。右のオレンジと釣り合わせる。
  // 画面幅で高さが変わっても同じ所に来るよう下端から置き、境目の手前で消える距離をとる
  { className: `bottom-40 ${LEFT} ${SKY_SIZE}`, tone: 'blob-dusty-blue' },
];

export default function SectionWash() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none bg-gradient-to-b from-white via-brand-mist/60 to-white"
    >
      {BLOBS.map((blob, i) => (
        <div
          key={i}
          className={`absolute ${blob.className}`}
          style={blob.top ? { top: blob.top } : undefined}
        >
          <div className={`absolute -inset-[237px] ${blob.tone}`} />
        </div>
      ))}
      {/* 上端: ヒーロー（下端は白）との境目で、ぼかしが途中から急に始まらないよう白から立ち上げる */}
      <div className="absolute inset-x-0 top-0 h-48 lg:h-72 bg-gradient-to-b from-white to-white/0" />
    </div>
  );
}
