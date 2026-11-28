import Link from 'next/link';
import { getT } from '@/lib/i18n';

export default async function ThanksPage() {
  const { t } = await getT();
  return (
    <div className="card center-card">
      <div className="big-icon" aria-hidden>✓</div>
      <h1>{t.thanks_title}</h1>
      <p>{t.thanks_text}</p>
      <p className="muted small">{t.thanks_remove}</p>
      <Link href="/" className="btn">{t.thanks_home}</Link>
    </div>
  );
}
