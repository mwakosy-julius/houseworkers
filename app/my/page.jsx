import Link from 'next/link';
import { db, dbConfigured } from '@/lib/db';
import { getT } from '@/lib/i18n';
import { currentWorkerId } from '@/lib/workerAuth';
import { photoUrl } from '@/lib/photo';
import { initials } from '@/lib/options';
import { workerLogout, setMyAvailability, deleteMyProfile } from '@/app/actions';
import LoginForm from './LoginForm';
import MyPhotoForm from './MyPhotoForm';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.nav_my, robots: { index: false } };
}

export default async function MyPage({ searchParams }) {
  const sp = await searchParams;
  const { t } = await getT();

  if (!dbConfigured) {
    return <div className="notice"><strong>{t.db_missing_title}</strong><p>{t.db_missing_text}</p></div>;
  }

  const workerId = await currentWorkerId();
  let w = null;
  if (workerId) {
    const sql = await db();
    [w] = await sql`select id, full_name, gender, status, available, photo_version from workers where id = ${workerId}`;
  }

  if (!w) {
    return (
      <div className="card center-card narrow-card">
        {sp.deleted && <p className="notice">{t.my_deleted}</p>}
        <h1>{t.my_login_title}</h1>
        <p className="muted">{t.my_login_text}</p>
        <LoginForm s={{ phone: t.my_phone, pin: t.my_pin, button: t.my_login_btn }} errors={t.my_errors} />
        <p className="muted small forgot">{t.my_forgot}</p>
        <p className="small">{t.my_not_registered} <Link href="/register">{t.nav_register}</Link></p>
      </div>
    );
  }

  const photo = photoUrl(w);
  const on = w.available;

  return (
    <div className="narrow my">
      <div className="my-head">
        <div className="worker-head big">
          {photo ? <img className="avatar photo" src={photo} alt="" /> : <span className={`avatar ${w.gender || ''}`} aria-hidden>{initials(w.full_name)}</span>}
          <div>
            <h1>{t.my_hello(w.full_name.split(' ')[0])}</h1>
            <span className={`status status-${w.status === 'approved' ? 'completed' : w.status === 'pending' ? 'pending' : 'failed'}`}>{t.my_status[w.status]}</span>
          </div>
        </div>
        <form action={workerLogout}><button className="btn btn-sm btn-outline" type="submit">{t.my_logout}</button></form>
      </div>

      {sp.saved === 'photo' && <p className="notice notice-ok">{t.my_saved_photo}</p>}

      <section className={`card availability ${on ? 'is-on' : 'is-off'}`}>
        <div className="availability-head">
          <span className="dot" aria-hidden />
          <div>
            <h2>{on ? t.my_on_title : t.my_off_title}</h2>
            <p className="muted">{on ? t.my_on_text : t.my_off_text}</p>
            {on && w.status === 'pending' && <p className="muted small">{t.my_pending_note}</p>}
          </div>
        </div>
        <form action={setMyAvailability}>
          <input type="hidden" name="available" value={on ? 'off' : 'on'} />
          <button className={`btn btn-block ${on ? 'btn-outline' : ''}`} type="submit">{on ? t.my_on_btn : t.my_off_btn}</button>
        </form>
        {sp.saved === 'available' && <p className="success small center">{t.my_saved_available}</p>}
      </section>

      <section className="card">
        <h2>{t.my_photo_title}</h2>
        <MyPhotoForm currentUrl={photo} labels={t.photo_labels} saveLabel={t.my_photo_save} errors={t.errors} />
      </section>

      {w.status === 'approved' && on && (
        <p className="center"><Link href={`/workers/${w.id}`}>{t.my_view} →</Link></p>
      )}

      <section className="card">
        <details className="danger-zone">
          <summary>{t.my_delete}</summary>
          <p className="muted small">{t.my_delete_text}</p>
          <form action={deleteMyProfile}>
            <button className="btn btn-danger btn-sm" type="submit">{t.my_delete_confirm}</button>
          </form>
        </details>
      </section>
    </div>
  );
}
