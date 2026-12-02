import Link from 'next/link';
import { db, dbConfigured } from '@/lib/db';
import { getT, tsh, formatTime } from '@/lib/i18n';
import { PRICE, ACCESS_HOURS, paymentMode, getAccess } from '@/lib/payments';
import { REGIONS, SKILLS, AVAILABILITY, label, ageFrom, initials } from '@/lib/options';
import { photoUrl } from '@/lib/photo';

const PAGE_SIZE = 24;

async function findWorkers({ q, region, skill, availability, limit }) {
  const sql = await db();
  const conds = [sql`status = 'approved' and available`];
  if (region) conds.push(sql`region = ${region}`);
  if (skill) conds.push(sql`${skill} = any(skills)`);
  if (availability) conds.push(sql`${availability} = any(availability)`);
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    conds.push(sql`(full_name ilike ${like} or area ilike ${like} or region ilike ${like})`);
  }
  const where = conds.reduce((a, c) => sql`${a} and ${c}`);
  const [rows, [{ count }]] = await Promise.all([
    sql`select id, full_name, gender, birth_year, region, area, skills, availability, experience_years, photo_version
        from workers where ${where} order by approved_at desc nulls last, id desc limit ${limit}`,
    sql`select count(*)::int as count from workers where ${where}`,
  ]);
  return { rows, count };
}

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const { lang, t } = await getT();

  const q = String(sp.q || '').trim().slice(0, 60);
  const region = REGIONS.includes(sp.region) ? sp.region : '';
  const skill = sp.skill in SKILLS ? sp.skill : '';
  const availability = sp.availability in AVAILABILITY ? sp.availability : '';
  const pages = Math.min(Math.max(parseInt(sp.pages, 10) || 1, 1), 20);
  const filtered = Boolean(q || region || skill || availability);

  const paid = paymentMode() !== 'off';
  let access = null;
  let result = null;
  let error = null;
  if (dbConfigured) {
    try {
      access = await getAccess();
      result = await findWorkers({ q, region, skill, availability, limit: PAGE_SIZE * pages });
    } catch (err) {
      console.error(err);
      error = t.db_error;
    }
  }

  const moreParams = new URLSearchParams({ ...(q && { q }), ...(region && { region }), ...(skill && { skill }), ...(availability && { availability }), pages: String(pages + 1) });

  return (
    <>
      <section className="hero">
        <span className="badge">{paid ? t.free_badge_paid : t.free_badge}</span>
        <h1>{t.hero_title}</h1>
        <p>{paid ? t.hero_text_paid(tsh(PRICE), ACCESS_HOURS) : t.hero_text}</p>
        <Link href="/register" className="btn btn-light">{t.hero_cta_worker} →</Link>
        <p className="hero-sub"><Link href="/my">{t.hero_cta_my}</Link></p>
      </section>

      {access?.until && <p className="access-note access-banner">{t.access_until(formatTime(access.until, lang))}</p>}

      <form className="card search" action="/" method="get">
        <div className="field grow">
          <label htmlFor="q">{t.search_q}</label>
          <input id="q" name="q" defaultValue={q} placeholder={t.search_q_ph} />
        </div>
        <div className="field">
          <label htmlFor="region">{t.search_region}</label>
          <select id="region" name="region" defaultValue={region}>
            <option value="">{t.any}</option>
            {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="skill">{t.search_skill}</label>
          <select id="skill" name="skill" defaultValue={skill}>
            <option value="">{t.any}</option>
            {Object.keys(SKILLS).map((k) => <option key={k} value={k}>{label(SKILLS, k, lang)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="availability">{t.search_availability}</label>
          <select id="availability" name="availability" defaultValue={availability}>
            <option value="">{t.any}</option>
            {Object.keys(AVAILABILITY).map((k) => <option key={k} value={k}>{label(AVAILABILITY, k, lang)}</option>)}
          </select>
        </div>
        <div className="search-actions">
          <button className="btn" type="submit">{t.search_btn}</button>
          {filtered && <Link href="/" className="link-muted">{t.clear}</Link>}
        </div>
      </form>

      {!dbConfigured && (
        <div className="notice">
          <strong>{t.db_missing_title}</strong>
          <p>{t.db_missing_text}</p>
        </div>
      )}
      {error && <div className="notice notice-error">{error}</div>}

      {result && (
        <section>
          <p className="results-count">{t.results_count(result.count)}</p>
          {result.rows.length === 0 ? (
            <p className="empty">{t.no_results}</p>
          ) : (
            <ul className="grid">
              {result.rows.map((w) => (
                <li key={w.id}>
                  <Link href={`/workers/${w.id}`} className="card worker-card">
                    <div className="worker-head">
                      {photoUrl(w) ? (
                        <img className="avatar photo" src={photoUrl(w)} alt="" loading="lazy" />
                      ) : (
                        <span className={`avatar ${w.gender || ''}`} aria-hidden>{initials(w.full_name)}</span>
                      )}
                      <div>
                        <h2>{w.full_name}</h2>
                        <p className="muted">📍 {w.area}, {w.region}</p>
                      </div>
                    </div>
                    <ul className="tags">
                      {w.skills.slice(0, 4).map((s) => <li key={s}>{label(SKILLS, s, lang)}</li>)}
                      {w.skills.length > 4 && <li>+{w.skills.length - 4}</li>}
                    </ul>
                    <p className="muted small">
                      {w.availability.map((a) => label(AVAILABILITY, a, lang)).join(' · ')}
                    </p>
                    <p className="muted small">
                      {t.age(ageFrom(w.birth_year))} · {t.years_exp(w.experience_years)}
                    </p>
                    <span className="card-link">{t.view_profile} →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {result.count > result.rows.length && (
            <p className="center">
              <Link href={`/?${moreParams}`} className="btn btn-outline" scroll={false}>{t.results_more}</Link>
            </p>
          )}
        </section>
      )}
    </>
  );
}
