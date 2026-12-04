import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { db } from '@/lib/db';

const COOKIE = 'hw_worker';
const SESSION_DAYS = 365;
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

// Cheap check (no database) used to decide whether to show the "My profile" link.
export async function hasWorkerCookie() {
  const c = await cookies();
  return Boolean(c.get(COOKIE)?.value);
}
