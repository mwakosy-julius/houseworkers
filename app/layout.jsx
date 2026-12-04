import { Suspense } from 'react';
import Link from 'next/link';
import './globals.css';
import { getT } from '@/lib/i18n';
import { SITE_NAME } from '@/lib/options';
import LangSwitch from './LangSwitch';
import { hasWorkerCookie } from '@/lib/workerAuth';

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
    description: t.hero_text,
  };
}

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0f6e56' };

export default async function RootLayout({ children }) {
  const { lang, t } = await getT();
  const isWorker = await hasWorkerCookie();
  return (
    <html lang={lang}>
      <body>
        <header className="site-header">
          <div className="wrap header-row">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden>⌂</span>
              {SITE_NAME}
            </Link>
            <nav className="nav">
              <Link href="/" className="nav-find">{t.nav_find}</Link>
              {isWorker && <Link href="/my" className="nav-my">{t.nav_my}</Link>}
              <Link href="/register" className="nav-cta">{t.nav_register}</Link>
              <Suspense fallback={null}>
                <LangSwitch lang={lang} label={t.switch_lang} />
              </Suspense>
            </nav>
          </div>
        </header>
        <main className="wrap main">{children}</main>
        <footer className="site-footer">
          <div className="wrap footer-row">
            <p>{t.footer}</p>
            <p className="footer-links">
              <Link href="/safety">{t.nav_safety}</Link>
              <span aria-hidden>·</span>
              <Link href="/admin">{t.footer_admin}</Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
