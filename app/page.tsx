import Header from './components/Header';
import Hero from './components/Hero';
import About from './components/About';
import Service from './components/Service';
import Works from './components/Works';
import Why from './components/Why';
import Company from './components/Company';
import Contact from './components/Contact';
import Footer from './components/Footer';
import RevealObserver from './components/RevealObserver';
import SectionWash from './components/SectionWash';

export default function Home() {
  return (
    <main className="relative overflow-hidden supports-[overflow:clip]:overflow-clip">
      <Header />
      <Hero />
      {/* ここから下は白い背景で、画面に固定したヒーローの動画を下から覆っていく。
          .hero-cover: ヒーローとの境目に動画が透けた線が出ないよう、白を少し上へ重ねる（globals.css） */}
      <div className="hero-cover relative z-[1] bg-white">
        {/* ABOUT〜WORKS は 1 枚の背景（青・オレンジのぼかし）を共有する */}
        <div className="relative">
          <SectionWash />
          <About />
          <Service />
          <Why />
          <Works />
        </div>
        <Company />
        <Contact />
        <Footer />
      </div>
      <RevealObserver />
    </main>
  );
}
