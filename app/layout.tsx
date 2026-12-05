import type { Metadata } from 'next';
import { Noto_Sans_JP, Zen_Kaku_Gothic_New, Space_Grotesk } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';

const notoSansJp = Noto_Sans_JP({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-noto-sans-jp',
  display: 'swap',
  preload: false,
});

const zenKaku = Zen_Kaku_Gothic_New({
  subsets: ['latin'],
  weight: ['700', '900'],
  variable: '--font-zen-kaku',
  display: 'swap',
  preload: false,
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
  preload: false,
});

/**
 * トップの見出し用の手書きフォント「851手書き雑フォント」（作者: 8:51:22 pm）。
 * 利用規約で Web フォントへの変換・改変・商用利用が認められている
 * （https://pm85122.onamae.jp/851fontTerm.html）。
 * 元のファイルは約 27MB あるため、見出しの文字（HERO_TITLE_TEXT）だけを取り出している。
 * 見出しの文言を変えたら、元のフォント（https://pm85122.onamae.jp/851fontpage.html）から作り直す:
 *   python3 -m fontTools.subset 851tegaki_zatsu_normal_0883.ttf --text="“らしさ”が輝く世界を。" \
 *     --flavor=woff2 --no-hinting --desubroutinize --output-file=app/fonts/851tegaki-zatsu-hero.woff2
 */
const tegakiZatsu = localFont({
  src: './fonts/851tegaki-zatsu-hero.woff2',
  weight: '400',
  variable: '--font-tegaki-zatsu',
  display: 'swap',
  // 見出しの 11 文字だけの小さなファイル（約 3KB）なので、最初に読み込む
  preload: true,
  // 代わりのフォントは tailwind の font-hand で指定する
  fallback: [],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://tabibito.site'),
  title: '株式会社たびびと | "らしさ"が輝く世界を。SNSマーケティング&スクール',
  description:
    '「もし、あの出会いがなかったら…」と思われる特別な存在であり続ける。株式会社たびびとは、SNS運用代行・広告運用、Threads特化スクールで、あなたの"らしさ"を伝える旅に伴走します。',
  keywords: ['SNSマーケティング', 'SNS運用代行', 'Threads', 'SNSスクール', '広告運用', '株式会社たびびと'],
  openGraph: {
    title: '株式会社たびびと | "らしさ"が輝く世界を。',
    description: 'SNSマーケティング×スクールで、あなたの旅に伴走する。',
    type: 'website',
    locale: 'ja_JP',
  },
};

/** フォント待ちの上限。これを過ぎたらフォントの到着を待たずに開幕アニメーションを始める */
const INTRO_FONT_TIMEOUT_MS = 1200;
/** 開幕アニメーションで最初から見えている文字（この文字のフォントを先に読み込んでおく） */
const HERO_TITLE_TEXT = '“らしさ”が輝く世界を。';
/** PC のヘッダー: ナビ（英字フォント）と CONTACT ボタン（本文フォント） */
const NAV_TEXT = 'ABOUTSERVICEWORKSCOMPANY';
const NAV_BUTTON_TEXT = 'CONTACT→';

/**
 * next/font のフォント名リストの先頭（実際の Web フォント）だけを返す。
 * 2 番目以降の代替フォントは Arial を元にした調整用で、Arial の無い端末（Android など）では
 * 読み込みに失敗し、待ち合わせ全体がすぐに終わってしまうため、待たない。
 */
function webFontFamily(fontFamily: string) {
  return fontFamily.split(',')[0].trim();
}

/**
 * <body> の先頭で実行する小さなスクリプト（React の読み込みを待たずに動く）。
 * - <html> に .js を付ける（JS が動く環境でだけ、アニメーション前の要素を隠す）
 * - ヒーロー見出し（トップページ）と PC のヘッダーのフォントが届いたら
 *   （最大 INTRO_FONT_TIMEOUT_MS）.intro を付け、CSS の開幕アニメーションを始める。
 *   途中でフォントが差し替わって文字が跳ねるのを防ぐ。スマホではヘッダーに文字が
 *   出ないので、見出しのフォントだけを待つ。
 * - 裏のタブで開かれたときは、表示されてから .intro を付ける（以前と同じく、見たときに再生）。
 * - 開幕のアニメーションがすべて終わったら .intro-done を付け、アニメーションを外す
 *   （途中で「視差効果を減らす」設定が切り替わっても、もう一度再生されないように）。
 * - 開幕から 3 秒たってもヘッダーが透明のまま（拡張機能などで CSS アニメーションが
 *   止められている）なら .js を外し、全部そのまま表示する。裏のタブでは表示されてから確かめる。
 * - 万一 8 秒たってもスクロール表示の準備ができなければ .js を外し、全部そのまま表示する。
 */
const introScript = `(function(){var d=document.documentElement,w=window,s=0,q=0,n=0,I='.intro-header,.intro-char,.intro-visual';d.classList.add('js');function visible(f){if(document.hidden){document.addEventListener('visibilitychange',function v(){if(!document.hidden){document.removeEventListener('visibilitychange',v);f()}})}else f()}function later(f){visible(function(){setTimeout(function(){document.hidden?later(f):f()},3000)})}function check(){var h=document.querySelector('.intro-header');if(h&&parseFloat(getComputedStyle(h).opacity)<.5)d.classList.remove('js')}function start(){if(!s){s=1;d.classList.add('intro');later(check)}}function go(){if(!q){q=1;visible(start)}}document.addEventListener('animationend',function(e){var t=e.target;if(t.matches&&t.matches(I)&&++n>=document.querySelectorAll(I).length)d.classList.add('intro-done')},true);setTimeout(go,${INTRO_FONT_TIMEOUT_MS});try{var f=document.fonts,l=[];if(w.matchMedia('(min-width: 1024px)').matches){l.push(f.load(${JSON.stringify(
  `700 16px ${webFontFamily(spaceGrotesk.style.fontFamily)}`,
)},${JSON.stringify(NAV_TEXT)}),f.load(${JSON.stringify(
  `700 16px ${webFontFamily(notoSansJp.style.fontFamily)}`,
)},${JSON.stringify(NAV_BUTTON_TEXT)}))}if(location.pathname==='/')l.push(f.load(${JSON.stringify(
  `400 16px ${webFontFamily(tegakiZatsu.style.fontFamily)}`,
)},${JSON.stringify(HERO_TITLE_TEXT)}));Promise.all(l).then(go,go)}catch(e){go()}setTimeout(function(){if(!w.__revealReady&&document.querySelector('[data-reveal]'))d.classList.remove('js')},8000)})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ja"
      className={`${notoSansJp.variable} ${zenKaku.variable} ${spaceGrotesk.variable} ${tegakiZatsu.variable}`}
      // <body> 先頭のスクリプトが .js / .intro を付けるため
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
        {children}
      </body>
    </html>
  );
}
