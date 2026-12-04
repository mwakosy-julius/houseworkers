import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, dbConfigured } from '@/lib/db';
import { getT, formatDate } from '@/lib/i18n';
import { getAccess } from '@/lib/payments';
import UnlockBox from '@/app/UnlockBox';
import { photoUrl } from '@/lib/photo';
import {
  SITE_NAME, SKILLS, AVAILABILITY, LANGUAGES,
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
  const access = await getAccess(w.id);
  // Someone who paid keeps the number even if the worker later switches off.
  const showContacts = w.available || access?.paid;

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

        {!w.available && <p className="notice unavailable">{t.profile_unavailable}</p>}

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

      {showContacts && (
        <section className="card contact-section">
          {access ? (
            <>
              <h2>{t.profile_contact}</h2>
              <div className="contact">
                <a className="btn" href={`tel:+${w.phone}`}>📞 {t.profile_call} {formatPhone(w.phone)}</a>
                {w.has_whatsapp && (
                  <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">💬 {t.profile_whatsapp}</a>
                )}
              </div>
              {access.paid && <p className="access-note">{t.access_paid}</p>}
            </>
          ) : (
            <UnlockBox workerId={w.id} workerName={w.full_name.split(' ')[0]} />
          )}
        </section>
      )}
    </div>
  );
}
