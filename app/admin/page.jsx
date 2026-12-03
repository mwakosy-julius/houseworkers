import Link from 'next/link';
import { db, dbConfigured } from '@/lib/db';
import { isAdmin, adminConfigured } from '@/lib/auth';
import { getT, formatDate, formatTime, tsh } from '@/lib/i18n';
import { paymentMode, PRICE, ACCESS_HOURS } from '@/lib/payments';
import { adminLogin, adminLogout, setWorkerStatus, deleteWorker, resolveReport, adminSetPin, adminSetAvailable } from '@/app/actions';
import { photoUrl } from '@/lib/photo';
import {
  SKILLS, AVAILABILITY, LANGUAGES, GENDERS, REPORT_REASONS,
  label, ageFrom, formatPhone,
} from '@/lib/options';

export const metadata = { title: 'Admin', robots: { index: false } };

const TABS = ['pending', 'approved', 'hidden', 'reports', 'payments'];

function Login({ t, wrong }) {
  return (
    <div className="card center-card narrow-card">
      <h1>{t.admin_title}</h1>
      {!adminConfigured ? (
        <p className="notice">{t.admin_not_set}</p>
      ) : (
        <form action={adminLogin} className="form">
          {wrong && <p className="notice notice-error">{t.admin_wrong}</p>}
          <div className="field">
            <label htmlFor="password">{t.admin_password}</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <button className="btn btn-block" type="submit">{t.admin_login}</button>
        </form>
      )}
    </div>
  );
}

function Btn({ action, tab, id, status, children, className = 'btn btn-sm' }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="tab" value={tab} />
      {status && <input type="hidden" name="status" value={status} />}
      <button className={className} type="submit">{children}</button>
    </form>
  );
}

function WorkerRow({ w, tab, t, lang, pinSet }) {
  return (
    <li className="card admin-item" id={`w${w.id}`}>
      <div className="admin-item-head">
        <div className="admin-who">
          {photoUrl(w) ? <a href={photoUrl(w)} target="_blank" rel="noreferrer"><img className="avatar photo" src={photoUrl(w)} alt="" /></a> : <span className="avatar" aria-hidden>?</span>}
          <div>
          <h3>
            {w.status === 'approved' ? <Link href={`/workers/${w.id}`}>{w.full_name}</Link> : w.full_name}
            <span className="muted small"> #{w.id}</span>
          </h3>
          <p className="muted small">
            {w.gender ? label(GENDERS, w.gender, lang) + ' · ' : ''}
            {t.age(ageFrom(w.birth_year))} · 📍 {w.area}, {w.region} · {t.years_exp(w.experience_years)}
          </p>
          <p className="chips">
            <span className={`status ${w.available ? 'status-completed' : 'status-pending'}`}>{w.available ? t.admin_available : t.admin_unavailable}</span>
          </p>
          </div>
        </div>
        <div className="admin-actions">
          {w.status !== 'approved' && <Btn action={setWorkerStatus} tab={tab} id={w.id} status="approved">{t.admin_approve}</Btn>}
          <form action={adminSetAvailable}>
            <input type="hidden" name="id" value={w.id} />
            <input type="hidden" name="tab" value={tab} />
            <input type="hidden" name="available" value={w.available ? 'off' : 'on'} />
            <button className="btn btn-sm btn-outline" type="submit">{w.available ? t.admin_switch_off : t.admin_switch_on}</button>
          </form>
          {w.status !== 'hidden' && <Btn action={setWorkerStatus} tab={tab} id={w.id} status="hidden" className="btn btn-sm btn-outline">{t.admin_hide}</Btn>}
          <details className="danger">
            <summary>{t.admin_delete}</summary>
            <Btn action={deleteWorker} tab={tab} id={w.id} className="btn btn-sm btn-danger">{t.admin_delete_confirm}</Btn>
          </details>
        </div>
      </div>
      <dl className="details compact">
        <dt>📞</dt>
        <dd>{formatPhone(w.phone)}{w.has_whatsapp ? ' (WhatsApp)' : ''}</dd>
        <dt>{t.profile_skills}</dt>
        <dd>{w.skills.map((s) => label(SKILLS, s, lang)).join(', ')}</dd>
        <dt>{t.profile_availability}</dt>
        <dd>{w.availability.map((a) => label(AVAILABILITY, a, lang)).join(', ')}</dd>
        {w.languages.length > 0 && (<><dt>{t.profile_languages}</dt><dd>{w.languages.map((l) => label(LANGUAGES, l, lang)).join(', ')}</dd></>)}
        {w.expected_pay && (<><dt>{t.profile_pay}</dt><dd>{w.expected_pay}</dd></>)}
        {w.about && (<><dt>{t.profile_about}</dt><dd className="about">{w.about}</dd></>)}
        {(w.reference_name || w.reference_phone) && (
          <>
            <dt>{t.admin_reference}</dt>
            <dd>{`${w.reference_name || ''} ${w.reference_phone ? formatPhone(w.reference_phone) : ''}`}</dd>
          </>
        )}
        <dt>{t.admin_registered}</dt>
        <dd>{formatDate(w.created_at, lang)}</dd>
      </dl>
      {pinSet && <p className="notice notice-ok">{t.admin_pin_done}</p>}
      <form action={adminSetPin} className="pin-reset">
        <input type="hidden" name="id" value={w.id} />
        <input type="hidden" name="tab" value={tab} />
        <label htmlFor={`pin-${w.id}`} className="small muted">{t.admin_pin_new}</label>
        <input id={`pin-${w.id}`} name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required className="pin" autoComplete="off" />
        <button className="btn btn-sm btn-outline" type="submit">{t.admin_pin_save}</button>
      </form>
    </li>
  );
}

function ReportRow({ r, t, lang }) {
  return (
    <li className={`card admin-item ${r.resolved ? 'resolved' : ''}`}>
      <div className="admin-item-head">
        <div>
          <h3>{label(REPORT_REASONS, r.reason, lang)}</h3>
          <p className="muted small">
            {t.admin_report_on}{' '}
            {r.worker_id ? <Link href={`/admin?tab=${r.worker_status || 'pending'}#w${r.worker_id}`}>{r.worker_name} #{r.worker_id}</Link> : '—'}
            {r.worker_status ? ` (${r.worker_status})` : ''} · {formatDate(r.created_at, lang)}
          </p>
        </div>
        <div className="admin-actions">
          {r.resolved ? (
            <span className="pill">{t.admin_resolved}</span>
          ) : (
            <Btn action={resolveReport} tab="reports" id={r.id} className="btn btn-sm btn-outline">{t.admin_resolve}</Btn>
          )}
          {r.worker_id && r.worker_status !== 'hidden' && (
            <Btn action={setWorkerStatus} tab="reports" id={r.worker_id} status="hidden" className="btn btn-sm btn-outline">{t.admin_hide}</Btn>
          )}
        </div>
      </div>
      {r.message && <p className="about">{r.message}</p>}
      {r.contact && <p className="muted small">{t.admin_contact}: {r.contact}</p>}
    </li>
  );
}

export default async function AdminPage({ searchParams }) {
  const sp = await searchParams;
  const { lang, t } = await getT();

  if (!(await isAdmin())) return <Login t={t} wrong={Boolean(sp.wrong)} />;

  if (!dbConfigured) {
    return <div className="notice"><strong>{t.db_missing_title}</strong><p>{t.db_missing_text}</p></div>;
  }

  const tab = TABS.includes(sp.tab) ? sp.tab : 'pending';
  const sql = await db();

  const [counts] = await sql`
    select
      count(*) filter (where status = 'pending')::int as pending,
      count(*) filter (where status = 'approved')::int as approved,
      count(*) filter (where status = 'hidden')::int as hidden,
      (select count(*) from reports where not resolved)::int as reports,
      (select count(*) from payments where status = 'completed' and mode = 'live')::int as payments
    from workers`;

  if (tab === 'payments') {
    const [sum] = await sql`
      select
        coalesce(sum(amount) filter (where completed_at > date_trunc('day', now() at time zone 'Africa/Dar_es_Salaam') at time zone 'Africa/Dar_es_Salaam'), 0)::int as today,
        coalesce(sum(amount) filter (where completed_at > now() - interval '7 days'), 0)::int as week,
        coalesce(sum(amount), 0)::int as total,
        count(*)::int as n
      from payments where status = 'completed' and mode = 'live'`;
    const payments = await sql`select * from payments order by created_at desc limit 200`;
    return (
      <AdminShell t={t} tab={tab} counts={counts}>
        <p className="notice">{t.admin_pay_mode(paymentMode())} · TSh {tsh(PRICE)} / {ACCESS_HOURS}h</p>
        <div className="stats">
          <div className="card stat"><span>{t.admin_pay_today}</span><strong>TSh {tsh(sum.today)}</strong></div>
          <div className="card stat"><span>{t.admin_pay_week}</span><strong>TSh {tsh(sum.week)}</strong></div>
          <div className="card stat"><span>{t.admin_pay_all}</span><strong>TSh {tsh(sum.total)}</strong><em>{sum.n} ×</em></div>
        </div>
        {payments.length === 0 ? (
          <p className="empty">{t.admin_empty}</p>
        ) : (
          <div className="table-wrap card">
            <table className="table">
              <thead><tr><th>#</th><th>⏱</th><th>📞</th><th>TSh</th><th>Status</th><th>Ref</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{formatTime(p.created_at, lang)}</td>
                    <td>{formatPhone(p.phone)}</td>
                    <td>{tsh(p.amount)}</td>
                    <td><span className={`status status-${p.status}`}>{p.status}</span>{p.mode === 'test' && <span className="pill">test</span>}{p.failure_reason && <div className="muted small">{p.failure_reason}</div>}</td>
                    <td className="ref">{p.reference || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminShell>
    );
  }

  const rows =
    tab === 'reports'
      ? await sql`
          select r.*, w.full_name as worker_name, w.status as worker_status
          from reports r left join workers w on w.id = r.worker_id
          order by r.resolved, r.created_at desc limit 200`
      : await sql`
          select * from workers where status = ${tab}
          order by ${tab === 'pending' ? sql`created_at asc` : sql`created_at desc`} limit 200`;

  return (
    <AdminShell t={t} tab={tab} counts={counts}>
      {rows.length === 0 ? (
        <p className="empty">{t.admin_empty}</p>
      ) : (
        <ul className="admin-list">
          {tab === 'reports'
            ? rows.map((r) => <ReportRow key={r.id} r={r} t={t} lang={lang} />)
            : rows.map((w) => <WorkerRow key={w.id} w={w} tab={tab} t={t} lang={lang} pinSet={sp.pinset === String(w.id)} />)}
        </ul>
      )}
    </AdminShell>
  );
}

function AdminShell({ t, tab, counts, children }) {
  return (
    <div>
      <div className="admin-top">
        <h1>{t.admin_title}</h1>
        <form action={adminLogout}><button className="btn btn-sm btn-outline" type="submit">{t.admin_logout}</button></form>
      </div>
      <nav className="tabs">
        {TABS.map((k) => (
          <Link key={k} href={`/admin?tab=${k}`} className={k === tab ? 'active' : ''}>
            {t[`admin_tab_${k}`]} <span className="count">{counts[k]}</span>
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
