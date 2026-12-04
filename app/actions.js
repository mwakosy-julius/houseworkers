'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { REGIONS, SKILLS, AVAILABILITY, LANGUAGES, GENDERS, normalizePhone } from '@/lib/options';
import { parsePhoto, savePhoto } from '@/lib/photo';
import { startWorkerSession, endWorkerSession, currentWorkerId } from '@/lib/workerAuth';
import { webhookUrl } from '@/lib/payments';
import { getAccess } from '@/lib/payments';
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
  const photo = parsePhoto(str(fd, 'photo_data'));
  if (photo.error) e.photo = photo.error;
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
          languages, experience_years, expected_pay, about, status, approved_at
        ) values (
          ${v.full_name}, ${v.gender in GENDERS ? v.gender : null}, ${new Date().getFullYear() - age},
          ${phone}, ${v.has_whatsapp}, ${v.region}, ${v.area}, ${v.skills}, ${v.availability},
          ${v.languages}, ${exp}, ${v.expected_pay || null}, ${v.about || null}, 'approved', now()
        ) returning id`;
      await savePhoto(tx, w.id, photo.buffer);
      return w.id;
    });
    // Keep them logged in on this phone so they can switch their profile on/off later.
    await startWorkerSession(workerId);
  } catch (err) {
    console.error('registerWorker failed', err);
    return { n, errors: { _form: 'server' }, values: v };
  }

  redirect('/register/thanks');
}

// ---------- Worker's own area (/my) ----------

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

export async function startPayment(prev, fd) {
  const n = (prev?.n || 0) + 1;
  const mode = paymentMode();
  const workerId = Number(fd.get('worker_id'));
  if (!Number.isInteger(workerId)) redirect('/');
  const next = `/workers/${workerId}`;
  const values = { phone: str(fd, 'phone'), name: str(fd, 'name').slice(0, 60) };
  if (mode === 'off') redirect(next);
  // Already paid for this worker on this phone: nothing to do.
  if (await getAccess(workerId)) redirect(next);
  {
    const sql = await db();
    const [worker] = await sql`select id from workers where id = ${workerId} and status = 'approved' and available`;
    if (!worker) redirect(next);
  }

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
      insert into payments (token, phone, amount, mode, next_path, worker_id)
      values (${token}, ${phone}, ${PRICE}, ${mode}, ${next}, ${workerId})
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
    // Show Snippe's own reason in small print so problems can be diagnosed.
    const detail = [err?.status, err?.errorCode, err?.message].filter(Boolean).join(' · ').slice(0, 200);
    const phoneProblem = err?.errorCode === 'validation_error' && /phone/i.test(err?.message || '');
    return { n, error: phoneProblem ? 'phone' : 'payment_server', detail, values };
  }

  redirect(`/pay/${paymentId}`);
}

// The payer gave up waiting. Snippe can't withdraw a prompt already sent to the
// phone, so this only stops waiting on the site; a PIN entered later still unlocks.
export async function cancelPayment(fd) {
  const id = Number(fd.get('id'));
  if (!Number.isInteger(id)) redirect('/');
  const token = await readToken();
  const sql = await db();
  const [p] = await sql`
    update payments set status = 'cancelled', failure_reason = 'Cancelled by payer'
    where id = ${id} and token = ${token} and status = 'pending'
    returning next_path`;
  const [row] = p ? [p] : await sql`select next_path from payments where id = ${id} and token = ${token}`;
  redirect(row?.next_path || '/');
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
