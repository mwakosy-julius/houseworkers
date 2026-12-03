'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { isAdmin, passwordMatches, setAdminCookie, clearAdminCookie } from '@/lib/auth';
import { REGIONS, SKILLS, AVAILABILITY, LANGUAGES, GENDERS, REPORT_REASONS, normalizePhone } from '@/lib/options';
import { parsePhoto, savePhoto } from '@/lib/photo';
import { validPin, hashPin, pinMatches, startWorkerSession, endWorkerSession, currentWorkerId, MAX_PIN_FAILURES, LOCK_MINUTES } from '@/lib/workerAuth';
import { webhookUrl } from '@/lib/payments';
import { PRICE, paymentMode, ensureToken, readToken, siteOrigin, snippe, applyStatus } from '@/lib/payments';

const str = (fd, k) => String(fd.get(k) ?? '').trim();
const pick = (fd, k, allowed) => [...new Set(fd.getAll(k).map(String))].filter((v) => v in allowed);

// ---------- Worker registration ----------

export async function registerWorker(prev, fd) {
  const n = (prev?.n || 0) + 1;

  // Simple bot trap: real people never fill in this hidden field.
  if (str(fd, 'website')) redirect('/register/thanks');

  const v = {
    full_name: str(fd, 'full_name').replace(/\s+/g, ' '),
    gender: str(fd, 'gender'),
    age: str(fd, 'age'),
    phone: str(fd, 'phone'),
    has_whatsapp: fd.get('has_whatsapp') === 'on',
    region: str(fd, 'region'),
    area: str(fd, 'area').replace(/\s+/g, ' '),
    skills: pick(fd, 'skills', SKILLS),
    availability: pick(fd, 'availability', AVAILABILITY),
    languages: pick(fd, 'languages', LANGUAGES),
    experience_years: str(fd, 'experience_years') || '0',
    expected_pay: str(fd, 'expected_pay'),
    about: str(fd, 'about'),
    reference_name: str(fd, 'reference_name'),
    reference_phone: str(fd, 'reference_phone'),
    consent: fd.get('consent') === 'on',
    adult: fd.get('adult') === 'on',
  };

  const e = {};
  if (v.full_name.length < 3 || v.full_name.length > 80) e.full_name = 'name';
  const age = Number(v.age);
  if (!Number.isInteger(age) || age < 18 || age > 75) e.age = 'age';
  const phone = normalizePhone(v.phone);
  if (!phone) e.phone = 'phone';
  if (!REGIONS.includes(v.region)) e.region = 'region';
  if (v.area.length < 2 || v.area.length > 60) e.area = 'area';
  if (!v.skills.length) e.skills = 'skills';
  if (!v.availability.length) e.availability = 'availability';
  const exp = Number(v.experience_years);
  if (!Number.isInteger(exp) || exp < 0 || exp > 50) e.experience_years = 'experience';
  if (v.expected_pay.length > 60) e.expected_pay = 'too_long';
  if (v.about.length > 600) e.about = 'too_long';
  if (v.reference_name.length > 80) e.reference_name = 'too_long';
  let refPhone = null;
  if (v.reference_phone) {
    refPhone = normalizePhone(v.reference_phone);
    if (!refPhone) e.reference_phone = 'phone';
  }
  const photo = parsePhoto(str(fd, 'photo_data'));
  if (photo.error) e.photo = photo.error;
  const pin = str(fd, 'pin');
  if (!validPin(pin)) e.pin = 'pin';
  else if (pin !== str(fd, 'pin2')) e.pin2 = 'pin_match';
  if (!v.consent) e.consent = 'consent';
  if (!v.adult) e.adult = 'adult';

  if (Object.keys(e).length) return { n, errors: e, values: v };

  try {
    const sql = await db();
    const [dupe] = await sql`select id from workers where phone = ${phone} and status <> 'hidden' limit 1`;
    if (dupe) return { n, errors: { phone: 'phone_taken' }, values: v };

    const workerId = await sql.begin(async (tx) => {
      const [w] = await tx`
        insert into workers (
          full_name, gender, birth_year, phone, has_whatsapp, region, area, skills, availability,
          languages, experience_years, expected_pay, about, reference_name, reference_phone, pin_hash
        ) values (
          ${v.full_name}, ${v.gender in GENDERS ? v.gender : null}, ${new Date().getFullYear() - age},
          ${phone}, ${v.has_whatsapp}, ${v.region}, ${v.area}, ${v.skills}, ${v.availability},
          ${v.languages}, ${exp}, ${v.expected_pay || null}, ${v.about || null},
          ${v.reference_name || null}, ${refPhone}, ${hashPin(pin)}
        ) returning id`;
      await savePhoto(tx, w.id, photo.buffer);
      return w.id;
    });
    // Log them in so they can manage their profile straight away.
    await startWorkerSession(workerId);
  } catch (err) {
    console.error('registerWorker failed', err);
    return { n, errors: { _form: 'server' }, values: v };
  }

  redirect('/register/thanks');
}

// ---------- Reports ----------

export async function reportWorker(fd) {
  const id = Number(fd.get('worker_id'));
  const reason = str(fd, 'reason');
  if (!Number.isInteger(id) || !(reason in REPORT_REASONS)) redirect('/');
  const sql = await db();
  await sql`
    insert into reports (worker_id, reason, message, contact)
    select ${id}, ${reason}, ${str(fd, 'message').slice(0, 1000) || null}, ${str(fd, 'contact').slice(0, 40) || null}
    where exists (select 1 from workers where id = ${id})`;
  redirect(`/workers/${id}?reported=1`);
}

// ---------- Worker's own area (/my) ----------

export async function workerLogin(prev, fd) {
  const n = (prev?.n || 0) + 1;
  const phoneRaw = str(fd, 'phone');
  const phone = normalizePhone(phoneRaw);
  const pin = str(fd, 'pin');
  const fail = (error) => ({ n, error, phone: phoneRaw });
  if (!phone || !validPin(pin)) return fail('wrong');

  const sql = await db();
  // Prefer a profile that isn't hidden if the number was registered more than once.
  const [w] = await sql`
    select id, pin_hash, pin_failures, pin_locked_until > now() as locked
    from workers where phone = ${phone}
    order by (status <> 'hidden') desc, id desc limit 1`;
  if (!w || !w.pin_hash) return fail('wrong');
  if (w.locked) return fail('locked');

  if (!pinMatches(pin, w.pin_hash)) {
    const failures = w.pin_failures + 1;
    await sql`
      update workers set
        pin_failures = ${failures >= MAX_PIN_FAILURES ? 0 : failures},
        pin_locked_until = ${failures >= MAX_PIN_FAILURES ? sql`now() + make_interval(mins => ${LOCK_MINUTES})` : sql`pin_locked_until`}
      where id = ${w.id}`;
    return fail(failures >= MAX_PIN_FAILURES ? 'locked' : 'wrong');
  }

  await sql`update workers set pin_failures = 0, pin_locked_until = null where id = ${w.id}`;
  await startWorkerSession(w.id);
  redirect('/my');
}

export async function workerLogout() {
  await endWorkerSession();
  redirect('/my');
}

async function requireWorker() {
  const id = await currentWorkerId();
  if (!id) redirect('/my');
  return id;
}

export async function setMyAvailability(fd) {
  const id = await requireWorker();
  const available = str(fd, 'available') === 'on';
  const sql = await db();
  await sql`update workers set available = ${available}, available_changed_at = now() where id = ${id}`;
  revalidatePath('/');
  redirect('/my?saved=available');
}

export async function updateMyPhoto(prev, fd) {
  const id = await requireWorker();
  const photo = parsePhoto(str(fd, 'photo_data'));
  if (photo.error) return { error: photo.error, n: (prev?.n || 0) + 1 };
  const sql = await db();
  await savePhoto(sql, id, photo.buffer);
  revalidatePath('/');
  redirect('/my?saved=photo');
}

export async function deleteMyProfile() {
  const id = await requireWorker();
  const sql = await db();
  await sql`delete from workers where id = ${id}`;
  await endWorkerSession();
  revalidatePath('/');
  redirect('/my?deleted=1');
}

// ---------- Paying to unlock contacts ----------

const safeNext = (p) => (typeof p === 'string' && p.startsWith('/') && !p.startsWith('//') ? p.slice(0, 200) : '/');

export async function startPayment(prev, fd) {
  const n = (prev?.n || 0) + 1;
  const mode = paymentMode();
  const next = safeNext(str(fd, 'next'));
  const values = { phone: str(fd, 'phone'), name: str(fd, 'name').slice(0, 60) };
  if (mode === 'off') redirect(next);

  const phone = normalizePhone(values.phone);
  if (!phone) return { n, error: 'phone', values };

  let paymentId;
  try {
    const token = await ensureToken();
    const sql = await db();

    // Stop a single browser from firing off lots of payment prompts.
    const [{ recent }] = await sql`
      select count(*)::int as recent from payments
      where token = ${token} and created_at > now() - interval '10 minutes'`;
    if (recent >= 5) return { n, error: 'too_many', values };

    const [row] = await sql`
      insert into payments (token, phone, amount, mode, next_path)
      values (${token}, ${phone}, ${PRICE}, ${mode}, ${next})
      returning id`;
    paymentId = row.id;

    if (mode === 'test') {
      await sql`update payments set reference = ${'test-' + row.id} where id = ${row.id}`;
    } else {
      const [first, ...rest] = (values.name || 'Mteja').split(/\s+/);
      const origin = await siteOrigin();
      const payment = await snippe().payments.mobile.create(
        {
          amount: PRICE,
          phoneNumber: phone,
          customer: {
            firstName: first,
            lastName: rest.join(' ') || 'HouseWorkers',
            email: process.env.SNIPPE_CUSTOMER_EMAIL || `malipo@${new URL(origin).hostname}`,
          },
          webhookUrl: await webhookUrl(),
          metadata: { paymentId: String(row.id) },
        },
        { idempotencyKey: `hw-pay-${row.id}` },
      );
      await sql`update payments set reference = ${payment.reference} where id = ${row.id}`;
    }
  } catch (err) {
    console.error('startPayment failed', err?.errorCode, err?.message);
    if (paymentId) {
      const sql = await db();
      await sql`update payments set status = 'failed', failure_reason = ${String(err?.message || err).slice(0, 300)} where id = ${paymentId}`;
    }
    return { n, error: err?.errorCode === 'validation_error' ? 'phone' : 'payment_server', values };
  }

  redirect(`/pay/${paymentId}`);
}

// Test mode only: lets you pretend a payment succeeded or failed.
export async function simulatePayment(fd) {
  const id = Number(fd.get('id'));
  const outcome = str(fd, 'outcome');
  if (paymentMode() !== 'test' || !Number.isInteger(id)) redirect('/');
  const token = await readToken();
  const sql = await db();
  const [p] = await sql`select id, token, mode from payments where id = ${id}`;
  if (p && p.token === token && p.mode === 'test') {
    await applyStatus(sql, { id }, outcome === 'success' ? 'completed' : 'failed', {
      reason: outcome === 'success' ? null : 'Test failure',
    });
  }
  redirect(`/pay/${id}`);
}

// ---------- Admin ----------

export async function adminLogin(fd) {
  if (passwordMatches(str(fd, 'password'))) {
    await setAdminCookie();
    redirect('/admin');
  }
  redirect('/admin?wrong=1');
}

export async function adminLogout() {
  await clearAdminCookie();
  redirect('/admin');
}

async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin');
}

const backTo = (fd) => {
  const tab = str(fd, 'tab');
  return ['pending', 'approved', 'hidden', 'reports', 'payments'].includes(tab) ? `/admin?tab=${tab}` : '/admin';
};

export async function setWorkerStatus(fd) {
  await requireAdmin();
  const id = Number(fd.get('id'));
  const status = str(fd, 'status');
  if (Number.isInteger(id) && ['approved', 'hidden', 'pending'].includes(status)) {
    const sql = await db();
    await sql`
      update workers set status = ${status},
        approved_at = case when ${status} = 'approved' then coalesce(approved_at, now()) else approved_at end
      where id = ${id}`;
  }
  revalidatePath('/');
  redirect(backTo(fd));
}

export async function adminSetPin(fd) {
  await requireAdmin();
  const id = Number(fd.get('id'));
  const pin = str(fd, 'pin');
  if (Number.isInteger(id) && validPin(pin)) {
    const sql = await db();
    await sql`update workers set pin_hash = ${hashPin(pin)}, pin_failures = 0, pin_locked_until = null where id = ${id}`;
    await sql`delete from worker_sessions where worker_id = ${id}`;
  }
  const back = backTo(fd);
  redirect(`${back}${back.includes('?') ? '&' : '?'}pinset=${id}#w${id}`);
}

export async function deleteWorker(fd) {
  await requireAdmin();
  const id = Number(fd.get('id'));
  if (Number.isInteger(id)) {
    const sql = await db();
    await sql`delete from workers where id = ${id}`;
  }
  revalidatePath('/');
  redirect(backTo(fd));
}

export async function resolveReport(fd) {
  await requireAdmin();
  const id = Number(fd.get('id'));
  if (Number.isInteger(id)) {
    const sql = await db();
    await sql`update reports set resolved = true where id = ${id}`;
  }
  redirect(backTo(fd));
}
