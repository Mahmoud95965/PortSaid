import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp } from '@/lib/auth/rateLimit';
import { verifyAndUpgradePassword } from '@/lib/auth/password';
import {
  sealMerchantSessionToken,
  MERCHANT_SESSION_COOKIE_NAME,
  MERCHANT_SESSION_MAX_AGE_SECONDS,
} from '@/lib/auth/merchantSession';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/partners/login — merchant sign-in for the partners portal.
 *
 * Body: { email, password }. The account must have been created by the
 * admin (there is no merchant self-registration). Passwords are
 * verified against the salted scrypt hash (same helper as user
 * accounts); a legacy SHA-256 hash is upgraded on the fly.
 *
 * On success a sealed httpOnly cookie (ps_merchant_session, 7 days)
 * is set. The session carries the merchant id — every partners API
 * route trusts ONLY that id, so a merchant can never open another
 * merchant's page or data. Rate-limited: 10 attempts / 15 min per IP.
 * Wrong email / wrong password / suspended account all return the
 * same generic message (no account enumeration).
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`partners-login:${ip}`, 10, 900);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, message: 'محاولات كتير — جرّب تاني بعد شوية.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, message: 'الإيميل وكلمة السر مطلوبين.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const { data: merchant, error } = await supabase
      .from('merchants')
      .select('id, name, email, password_hash, status, session_version')
      .eq('email', email)
      .maybeSingle();
    if (error || !merchant) {
      return NextResponse.json(
        { ok: false, message: 'الإيميل أو كلمة السر غير صحيحة.' },
        { status: 401 }
      );
    }
    if (merchant.status !== 'active') {
      return NextResponse.json(
        { ok: false, message: 'الإيميل أو كلمة السر غير صحيحة.' },
        { status: 401 }
      );
    }

    const check = verifyAndUpgradePassword(password, merchant.password_hash);
    if (!check.valid) {
      return NextResponse.json(
        { ok: false, message: 'الإيميل أو كلمة السر غير صحيحة.' },
        { status: 401 }
      );
    }
    if (check.needsUpgrade && check.upgradedHash) {
      await supabase
        .from('merchants')
        .update({ password_hash: check.upgradedHash })
        .eq('id', merchant.id);
    }

    const token = sealMerchantSessionToken({
      merchantId: merchant.id,
      name: merchant.name,
      email: merchant.email,
      sessionVersion: merchant.session_version ?? 1,
    });

    const res = NextResponse.json({
      ok: true,
      merchant: { id: merchant.id, name: merchant.name, email: merchant.email },
    });
    res.cookies.set(MERCHANT_SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: MERCHANT_SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    console.error('Error in POST /api/partners/login:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تسجيل الدخول.' }, { status: 500 });
  }
}
