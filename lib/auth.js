import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'hw_admin';

export const adminConfigured = Boolean(process.env.ADMIN_PASSWORD);

function token() {
  return createHmac('sha256', process.env.ADMIN_PASSWORD || '').update('houseworkers-admin-v1').digest('hex');
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function passwordMatches(input) {
  return adminConfigured && safeEqual(input || '', process.env.ADMIN_PASSWORD);
}

export async function isAdmin() {
  if (!adminConfigured) return false;
  const c = await cookies();
  const v = c.get(COOKIE)?.value;
  return Boolean(v) && safeEqual(v, token());
}

export async function setAdminCookie() {
  const c = await cookies();
  c.set(COOKIE, token(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearAdminCookie() {
  const c = await cookies();
  c.delete(COOKIE);
}
