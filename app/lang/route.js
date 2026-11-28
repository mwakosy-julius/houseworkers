import { NextResponse } from 'next/server';

export function GET(request) {
  const url = new URL(request.url);
  const to = url.searchParams.get('to') === 'en' ? 'en' : 'sw';
  let next = url.searchParams.get('next') || '/';
  if (!next.startsWith('/') || next.startsWith('//')) next = '/';

  const res = NextResponse.redirect(new URL(next, request.url));
  res.cookies.set('lang', to, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  return res;
}
