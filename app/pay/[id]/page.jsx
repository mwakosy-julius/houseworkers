import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, dbConfigured } from '@/lib/db';
import { getT, tsh, formatTime } from '@/lib/i18n';
import { readToken } from '@/lib/payments';
import { simulatePayment, cancelPayment } from '@/app/actions';
import { formatPhone } from '@/lib/options';
import PayStatus from './PayStatus';

export const metadata = { title: 'Malipo', robots: { index: false } };

export default async function PayPage({ params }) {
  const { id } = await params;
  if (!dbConfigured || !/^\d{1,9}$/.test(id)) notFound();
  const token = await readToken();
  const sql = await db();
  const [p] = await sql`select * from payments where id = ${Number(id)}`;
  if (!p || !token || p.token !== token) notFound();

  const { lang, t } = await getT();
  const next = p.next_path || '/';
  const price = tsh(p.amount);

  if (p.status === 'completed') {
    return (
      <div className="card center-card">
        <div className="big-icon" aria-hidden>✓</div>
        <h1>{t.pay_done_title}</h1>
        <p>{t.pay_done_text}</p>
        <Link href={next} className="btn">{t.pay_continue} →</Link>
      </div>
    );
  }

  if (p.status !== 'pending') {
    return (
      <div className="card center-card">
        <div className="big-icon big-icon-bad" aria-hidden>!</div>
        <h1>{t.pay_failed_title}</h1>
        <p>{t.pay_failed_text}</p>
        <Link href={next} className="btn">{t.pay_retry}</Link>
      </div>
    );
  }

  return (
    <div className="card center-card">
      <div className="spinner" aria-hidden />
      <h1>{t.pay_waiting_title}</h1>
      <p>{t.pay_waiting_text(price)}</p>
      <p className="muted small">📱 {formatPhone(p.phone)}</p>
      <PayStatus id={p.id} createdAt={new Date(p.created_at).getTime()} slowText={t.pay_waiting_slow} retryText={t.pay_retry} next={next} />

      <form action={cancelPayment} className="cancel-form">
        <input type="hidden" name="id" value={p.id} />
        <button className="btn-link" type="submit">{t.pay_cancel}</button>
      </form>

      {p.mode === 'test' && (
        <div className="test-box">
          <p><strong>{t.pay_test_note}</strong></p>
          <div className="contact center-row">
            <form action={simulatePayment}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="outcome" value="success" />
              <button className="btn btn-sm" type="submit">{t.pay_test_success}</button>
            </form>
            <form action={simulatePayment}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="outcome" value="fail" />
              <button className="btn btn-sm btn-outline" type="submit">{t.pay_test_fail}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
