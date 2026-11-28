/**
 * جلسات التجار (بوابة partners) — نفس نمط جلسات المستخدمين لكن منفصل
 * تماماً: كوكي مختوم HMAC باسم مختلف، وتحقق من رقم إصدار الجلسة في
 * جدول merchants. تغيير كلمة السر أو إيقاف الحساب من المسؤول بيزيد
 * session_version فكل جلسات التاجر بتبطل فوراً على كل الخوادم.
 *
 * قاعدة الأمان: التاجر مبيوصلش غير لبياناته هو — كل مسار خادم بياخد
 * merchantId من الجلسة المختومة دي بس، ومفيش merchant_id بيتاخد
 * من العميل أبداً.
 */

import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getSupabaseServer } from '@/lib/supabase/server';
import { getSessionSecret } from '@/lib/auth/session';

export interface MerchantSessionPayload {
  sessionId: string;
  merchantId: string;
  name: string;
  email: string;
  sessionVersion?: number;
  iat: number;
  exp: number;
}

export const MERCHANT_SESSION_COOKIE_NAME = 'ps_merchant_session';
export const MERCHANT_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export function sealMerchantSessionToken(
  payload: Omit<MerchantSessionPayload, 'iat' | 'exp' | 'sessionId'> & { sessionId?: string },
  maxAgeSeconds = MERCHANT_SESSION_MAX_AGE_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: MerchantSessionPayload = {
    sessionId: payload.sessionId || crypto.randomUUID(),
    merchantId: payload.merchantId,
    name: payload.name,
    email: payload.email,
    sessionVersion: payload.sessionVersion || 1,
    iat: now,
    exp: now + maxAgeSeconds,
  };

  const payloadJson = JSON.stringify(fullPayload);
  const payloadB64 = Buffer.from(payloadJson, 'utf-8').toString('base64url');

  const hmac = crypto.createHmac('sha256', getSessionSecret());
  hmac.update(payloadB64);
  const sigB64 = hmac.digest('base64url');

  return `${payloadB64}.${sigB64}`;
}

export function unsealMerchantSessionToken(token: string): MerchantSessionPayload | null {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;

  const hmac = crypto.createHmac('sha256', getSessionSecret());
  hmac.update(payloadB64);
  const expectedSigB64 = hmac.digest('base64url');

  const sigA = Buffer.from(sigB64, 'utf-8');
  const sigB = Buffer.from(expectedSigB64, 'utf-8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as MerchantSessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    if (!payload.merchantId) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * فك جلسة التاجر + تحقق من رقم إصدارها وحالة الحساب في قاعدة البيانات.
 * - خطأ في الاستعلام: بيسمح (التحقق الموقّع لسه ساري).
 * - التاجر مش موجود أو موقوف: بيرفض الجلسة.
 */
export async function unsealMerchantSessionTokenAsync(
  token: string
): Promise<MerchantSessionPayload | null> {
  const payload = unsealMerchantSessionToken(token);
  if (!payload) return null;

  let supabase: ReturnType<typeof getSupabaseServer>;
  try {
    supabase = getSupabaseServer();
  } catch {
    return payload;
  }
  if (!supabase) return payload;

  const { data, error } = await supabase
    .from('merchants')
    .select('session_version, status')
    .eq('id', payload.merchantId)
    .maybeSingle();
  if (error) return payload;
  if (!data) return null;
  if (data.status !== 'active') return null;
  const currentVersion = typeof data.session_version === 'number' ? data.session_version : 1;
  const tokenVersion = typeof payload.sessionVersion === 'number' ? payload.sessionVersion : 1;
  if (tokenVersion !== currentVersion) return null;
  return payload;
}

/** يقرأ جلسة التاجر من الكوكي ويرجعها، أو null لو مفيش جلسة صالحة. */
export async function getMerchantSession(): Promise<MerchantSessionPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(MERCHANT_SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return unsealMerchantSessionTokenAsync(token);
}

/** يبطل كل جلسات التاجر (تغيير كلمة السر / إيقاف الحساب). */
export async function revokeAllMerchantSessions(merchantId: string): Promise<void> {
  if (!merchantId) return;
  try {
    const supabase = getSupabaseServer();
    if (!supabase) return;
    const { data } = await supabase
      .from('merchants')
      .select('session_version')
      .eq('id', merchantId)
      .maybeSingle();
    const next = (typeof data?.session_version === 'number' ? data.session_version : 1) + 1;
    await supabase.from('merchants').update({ session_version: next }).eq('id', merchantId);
  } catch {
    // best effort
  }
}
