'use client';

import { usePathname, useSearchParams } from 'next/navigation';

export default function LangSwitch({ lang, label }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const qs = params.toString();
  const next = pathname + (qs ? `?${qs}` : '');
  const to = lang === 'en' ? 'sw' : 'en';
  return (
    <a className="lang" href={`/lang?to=${to}&next=${encodeURIComponent(next)}`}>
      {label}
    </a>
  );
}
