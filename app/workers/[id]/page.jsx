import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, dbConfigured } from '@/lib/db';
import { getT, formatDate, formatTime } from '@/lib/i18n';
import { reportWorker } from '@/app/actions';
import { getAccess } from '@/lib/payments';
import UnlockBox from '@/app/UnlockBox';
import { photoUrl } from '@/lib/photo';
import {
  SITE_NAME, SKILLS, AVAILABILITY, LANGUAGES, REPORT_REASONS,
  label, ageFrom, initials, formatPhone,
} from '@/lib/options';

async function getWorker(id) {
  if (!dbConfigured || !/^\d{1,9}$/.test(id)) return null;
  const sql = await db();
  const [w] = await sql`
    select id, full_name, gender, birth_year, phone, has_whatsapp, region, area, skills,
           availability, languages, experience_years, expected_pay, about, approved_at, available, photo_version
    from workers where id = ${Number(id)} and status = 'approved'`;
  return w || null;
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const w = await getWorker(id).catch(() => null);
  return { title: w ? `${w.full_name} — ${w.area}` : undefined };
}

export default async function WorkerPage({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const { lang, t } = await getT();
  const w = await getWorker(id);
  if (!w) notFound();
  const access = await getAccess();

  const wa =`https://wa.me/${w.phone}?text=${encodeURIComponent(t.wa_message(SITE_NAME))}`;

  return (
    <div className="profile">
      <Link href="/" className="link-muted">{t.back}</Link>

      <section className="card profile-main">
        <div className="worker-head big">
          {photoUrl(w) ? (
            <img className="avatar photo" src={photoUrl(w)} alt={w.full_name} />
          ) : (
            <span className={`avatar ${w.gender || ''}`} aria-hidden>{initials(w.full_name)}</span>
          )}
          <div>
            <h1>{w.full_name}</h1>
            <p className="muted">📍 {w.area}, {w.region}</p>
            <p className="muted small">{t.age(ageFrom(w.birth_year))} · {t.years_exp(w.experience_years)}</p>
          </div>
        </div>

        {!w.available ? (
          <p className="notice unavailable">{t.profile_unavailable}</p>
        ) : access ? (
          <div className="contact-wrap">
            <div className="contact">
              <a className="btn" href={`tel:+${w.phone}`}>📞 {t.profile_call} {formatPhone(w.phone)}</a>
              {w.has_whatsapp && (
                <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">💬 {t.profile_whatsapp}</a>
              )}
            </div>
            {access.until && <p className="access-note">{t.access_until(formatTime(access.until, lang))}</p>}
          </div>
        ) : (
          <UnlockBox next={`/workers/${w.id}`} />
        )}

        <dl className="details">
          <dt>{t.profile_skills}</dt>
          <dd><ul className="tags">{w.skills.map((s) => <li key={s}>{label(SKILLS, s, lang)}</li>)}</ul></dd>
          <dt>{t.profile_availability}</dt>
          <dd>{w.availability.map((a) => label(AVAILABILITY, a, lang)).join(' · ')}</dd>
          {w.languages.length > 0 && (
            <>
              <dt>{t.profile_languages}</dt>
              <dd>{w.languages.map((l) => label(LANGUAGES, l, lang)).join(', ')}</dd>
            </>
          )}
          {w.expected_pay && (
            <>
              <dt>{t.profile_pay}</dt>
              <dd>{w.expected_pay}</dd>
            </>
          )}
          {w.about && (
            <>
              <dt>{t.profile_about}</dt>
              <dd className="about">{w.about}</dd>
            </>
          )}
          {w.approved_at && (
            <>
              <dt>{t.profile_listed}</dt>
              <dd>{formatDate(w.approved_at, lang)}</dd>
            </>
          )}
        </dl>
      </section>

      <aside className="card safety-box">
        <h2>{t.safety_short_title}</h2>
        <ul>{t.safety_short.map((s) => <li key={s}>{s}</li>)}</ul>
        <Link href="/safety">{t.safety_more} →</Link>
      </aside>

      <section className="card report">
        {sp.reported ? (
          <p className="success">{t.report_thanks}</p>
        ) : (
          <details>
            <summary>{t.report_title}</summary>
            <form action={reportWorker} className="form">
              <input type="hidden" name="worker_id" value={w.id} />
              <fieldset className="field">
                <legend>{t.report_reason}</legend>
                {Object.keys(REPORT_REASONS).map((k) => (
                  <label key={k} className="check">
                    <input type="radio" name="reason" value={k} required />
                    {label(REPORT_REASONS, k, lang)}
                  </label>
                ))}
              </fieldset>
              <div className="field">
                <label htmlFor="message">{t.report_message}</label>
                <textarea id="message" name="message" rows={3} maxLength={1000} />
              </div>
              <div className="field">
                <label htmlFor="contact">{t.report_contact}</label>
                <input id="contact" name="contact" inputMode="tel" maxLength={40} />
              </div>
              <button className="btn btn-outline" type="submit">{t.report_btn}</button>
            </form>
          </details>
        )}
      </section>
    </div>
  );
}
