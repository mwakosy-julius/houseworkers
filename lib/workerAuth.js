import { cookies } from 'next/headers';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/db';

const COOKIE = 'hw_worker';
const SESSION_DAYS = 365;
export const MAX_PIN_FAILURES = 5;
export const LOCK_MINUTES = 30;

export const validPin = (pin) => /^\d{4}$/.test(pin);

export function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pin, salt, 32).toString('hex')}`;
}

export function pinMatches(pin, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const a = scryptSync(String(pin), salt, 32);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

// Only call from a server action.
export async function startWorkerSession(workerId) {
  const token = randomBytes(24).toString('hex');
  const sql = await db();
  await sql`delete from worker_sessions where expires_at < now()`;
  await sql`insert into worker_sessions (token, worker_id, expires_at)
            values (${token}, ${workerId}, now() + make_interval(days => ${SESSION_DAYS}))`;
  const c = await cookies();
  c.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

export async function endWorkerSession() {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (token) {
    const sql = await db();
    await sql`delete from worker_sessions where token = ${token}`;
  }
  c.delete(COOKIE);
}

// Returns the logged-in worker's id, or null.
export async function currentWorkerId() {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{48}$/.test(token)) return null;
  const sql = await db();
  const [row] = await sql`select worker_id from worker_sessions where token = ${token} and expires_at > now()`;
  return row?.worker_id ?? null;
}
