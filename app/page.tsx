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
      {/* ABOUT〜WORKS は 1 枚の背景（トップと同じ青・オレンジのぼかし）を共有する */}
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
      <RevealObserver />
    </main>
  );
}
