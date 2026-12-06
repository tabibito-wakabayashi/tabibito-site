import HeroTitle from './HeroTitle';
import HeroVideo from './HeroVideo';

/**
 * トップのヒーロー。画面に固定した動画の上に、手書きの見出しを重ねる。
 * 動画の再生（開幕に合わせた再生・画面の外での停止など）は HeroVideo（ブラウザ側）が担う。
 * 見出しはサーバー側で描画し、手書きの文字データをブラウザ向けの JS に含めない。
 */
export default function Hero() {
  return (
    <HeroVideo>
      <HeroTitle />
    </HeroVideo>
  );
}
