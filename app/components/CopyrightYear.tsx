'use client';

import { useEffect, useState } from 'react';

/**
 * フッターの著作権表示の年。
 * ページはビルド時に作られるため、そのままだと年が変わってもビルドし直すまで
 * 古い年が出る。表示した後で現在の年に合わせる（サーバー側の HTML との
 * 食い違いエラーを起こさない書き方）。
 */
export default function CopyrightYear({ initial }: { initial: number }) {
  const [year, setYear] = useState(initial);
  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);
  return <>{year}</>;
}
