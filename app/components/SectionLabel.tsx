import type { ReactNode } from 'react';

/**
 * セクション名のラベル（英字の前後に短い線）。見た目は globals.css の .section-label。
 * Service.tsx・tokutei-shogyo・privacy-policy と Contact.tsx（白い版）は、同じ形をこの部品を使わずに書いている。
 * 見た目を変えるときは、そちらも合わせて直す。
 */
export default function SectionLabel({
  children,
  center = false,
}: {
  children: ReactNode;
  /** 中央ぞろえにする */
  center?: boolean;
}) {
  return (
    <div className={center ? 'section-label justify-center' : 'section-label'}>
      <span className="w-8 h-[2px] bg-brand-sky" />
      {children}
      <span className="w-8 h-[2px] bg-brand-sky" />
    </div>
  );
}
