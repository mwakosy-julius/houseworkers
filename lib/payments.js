import { cookies, headers } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { Snippe } from '@snippe/sdk';
import { db, dbConfigured } from '@/lib/db';

// ---------- Settings (all from Vercel Environment Variables) ----------

// TSh charged to unlock contacts. Snippe's minimum is 500.
export const PRICE = Math.max(500, parseInt(process.env.CONTACT_PRICE || '1000', 10) || 1000);
// How long one payment keeps contacts unlocked.
export const ACCESS_HOURS = Math.max(1, parseInt(process.env.ACCESS_HOURS || '24', 10) || 24);

// Snippe settings. Either naming style works in Vercel:
//   SNP_SECRET_KEY     or SNIPPE_API_KEY         (API key from the Snippe dashboard)
//   SNP_WEBHOOK_SECRET or SNIPPE_WEBHOOK_SECRET  (Settings → Webhook Secret)
//   SNP_BASE_URL       (optional, default https://api.snippe.sh)
//   SNP_WEBHOOK_URL    (optional, default https://<this site>/api/snippe/webhook)
// Pasted values often carry spaces or quotes; strip them.
const clean = (v) => String(v || '').trim().replace(/^["']+|["']+$/g, '').trim();

export const SNIPPE_KEY = clean(process.env.SNP_SECRET_KEY || process.env.SNIPPE_API_KEY);
export const SNIPPE_WEBHOOK_SECRET = clean(process.env.SNP_WEBHOOK_SECRET || process.env.SNIPPE_WEBHOOK_SECRET);

// The SDK adds /v1/... itself, so the base must be just https://api.snippe.sh.
function snippeBaseUrl() {
  const raw = clean(process.env.SNP_BASE_URL);
  if (!raw) return undefined;
  const url = raw.replace(/\/+$/, '').replace(/\/(api\/)?v\d+$/i, '').replace(/\/api$/i, '');
  return /^https:\/\/[^/]+$/i.test(url) ? url : undefined; // ignore anything odd and use the default
}

// 'live'  → real payments through Snippe (API key is set)
// 'test'  → fake payments you can approve yourself (PAYMENT_MODE=test, no key)
// 'off'   → contacts are free for everyone (default, or PAYMENT_MODE=off)
export function paymentMode() {
  const forced = (process.env.PAYMENT_MODE || '').toLowerCase();
  if (forced === 'off') return 'off';
  if (SNIPPE_KEY) return 'live';
  if (forced === 'test') return 'test';
  return 'off';
}

let snippeClient;
export function snippe() {
  if (!snippeClient) {
    snippeClient = new Snippe({
      apiKey: SNIPPE_KEY,
      timeoutMs: 20000,
      ...(snippeBaseUrl() && { baseUrl: snippeBaseUrl() }),
    });
  }
  return snippeClient;
}

// ---------- Browser access token ----------

const COOKIE = 'hw_access';

export async function readToken() {
  const c = await cookies();
  const v = c.get(COOKIE)?.value;
  return v && /^[a-f0-9]{48}$/.test(v) ? v : null;
}

// Only call from a server action or route handler (it may set a cookie).
export async function ensureToken() {
  const existing = await readToken();
  if (existing) return existing;
  const token = randomBytes(24).toString('hex');
  const c = await cookies();
  c.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return token;
}

// Returns { free: true } when payments are off, { until: Date } when this
// browser has paid recently, or null when contacts are locked.
export async function getAccess() {
  if (paymentMode() === 'off' || !dbConfigured) return { free: true };
  const token = await readToken();
  if (!token) return null;
  const sql = await db();
  const [row] = await sql`
    select completed_at + make_interval(hours => ${ACCESS_HOURS}) as until
    from payments
    where token = ${token} and status = 'completed'
      and completed_at > now() - make_interval(hours => ${ACCESS_HOURS})
    order by completed_at desc limit 1`;
  return row ? { until: row.until } : null;
}

export async function webhookUrl() {
  const custom = clean(process.env.SNP_WEBHOOK_URL);
  if (/^https:\/\/[^\s]+$/i.test(custom)) return custom;
  return `${await siteOrigin()}/api/snippe/webhook`;
}

export async function siteOrigin() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || (host?.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// ---------- Status updates (shared by webhook, polling and test mode) ----------

const FINAL = ['completed', 'failed', 'cancelled', 'reversed'];

// Moves a payment to a new status. Only pending payments can complete/fail;
// a completed payment can only become reversed. Returns the updated row.
export async function applyStatus(sql, { id, reference }, status, { amount, reason } = {}) {
  if (!FINAL.includes(status)) return null;
  const match = id ? sql`id = ${id}` : sql`reference = ${reference}`;

  // Never unlock for less than the price.
  if (status === 'completed' && amount != null) {
    const [p] = await sql`select amount from payments where ${match}`;
    if (p && Number(amount) < p.amount) {
      status = 'failed';
      reason = `Paid ${amount}, expected ${p.amount}`;
    }
  }

  const allowedFrom = status === 'reversed' ? ['pending', 'completed'] : ['pending'];
  const [row] = await sql`
    update payments set
      status = ${status},
      failure_reason = coalesce(${reason ?? null}, failure_reason),
      completed_at = case when ${status} = 'completed' then now() else completed_at end
    where ${match} and status = any(${allowedFrom})
    returning *`;
  return row || null;
}
