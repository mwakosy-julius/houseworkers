import Link from 'next/link';
import { getT } from '@/lib/i18n';

export default async function NotFound() {
  const { lang } = await getT();
  return (
    <div className="card center-card">
      <h1>404</h1>
      <p>{lang === 'en' ? 'This page or profile was not found.' : 'Ukurasa au wasifu huu haukupatikana.'}</p>
      <Link href="/" className="btn">{lang === 'en' ? 'Back to home' : 'Rudi mwanzo'}</Link>
    </div>
  );
}
