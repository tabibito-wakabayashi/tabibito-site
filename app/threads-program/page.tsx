import type { Metadata } from 'next';
import Header from '../components/Header';
import Footer from '../components/Footer';

// 専用ページの内容は非公開中のため「更新中」のみを表示しています。
// 以前の内容は git 履歴（commit 99a75ce）に残っています。
// 戻すときは、そのページが使う public/images/school-1.jpg も 99a75ce から戻すこと（6b29ef6 で削除済み）。
export const metadata: Metadata = {
  title: '更新中 | 株式会社たびびと',
  description: 'このページは現在更新中です。',
  robots: { index: false, follow: true },
};

export default function ThreadsProgramPage() {
  return (
    <main className="relative overflow-hidden bg-white">
      <Header />

      <section className="relative flex min-h-[70vh] items-center pt-32 md:pt-40 pb-20 md:pb-28 overflow-hidden">
        {/* 背景の淡いぼかし（水色・オレンジ） */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-[28rem] h-[28rem] rounded-full bg-brand-sky/15 blur-3xl" />
        <div className="pointer-events-none absolute top-40 -left-32 w-[26rem] h-[26rem] rounded-full bg-brand-sunset/15 blur-3xl" />

        <div className="section-container relative w-full text-center">
          <h1 className="font-display text-4xl md:text-6xl font-black tracking-tight text-brand-ink">
            更新中
          </h1>
          <p className="mt-6 text-brand-ink/70 leading-loose">
            ただいまページを更新しております。
          </p>
          <div className="mt-10 flex justify-center">
            <a href="/" className="btn-secondary">
              トップページへ戻る
            </a>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
