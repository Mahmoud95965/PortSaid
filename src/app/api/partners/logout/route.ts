import { NextResponse } from 'next/server';
import { MERCHANT_SESSION_COOKIE_NAME } from '@/lib/auth/merchantSession';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/partners/logout — clears the merchant session cookie. */
export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(MERCHANT_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
