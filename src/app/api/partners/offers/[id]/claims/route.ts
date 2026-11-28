import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';
import { getMerchantSession } from '@/lib/auth/merchantSession';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/partners/offers/[id]/claims — the logged-in merchant's
 * claims for ONE of their own offers (the claims page).
 *
 * The merchant id comes ONLY from the sealed session cookie — never
 * from the request — and the offer must be assigned to this merchant
 * (merchant_offers), so a merchant can never open another merchant's
 * claims. Response: the offer + its claims (newest first, latest
 * 100) + per-tier counts.
 *
 * Privacy: each claim shows the customer's name AND email (+ the
 * tier and date the merchant needs to honour the discount) —
 * Mahmoud approved showing the email to the merchant on 29 Nov
 * 2026. No phone and no device identifier is ever returned.
 * The email is looked up from the users table via the claim's
 * user_id; legacy claims without a user_id show no email.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const offerId = params?.id || '';
    if (!offerId) {
      return NextResponse.json({ ok: false, message: 'معرّف العرض مطلوب.' }, { status: 400 });
    }

    const session = await getMerchantSession();
    if (!session) {
      return NextResponse.json({ ok: false, message: 'سجّل دخولك الأول.' }, { status: 401 });
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const { data: merchant, error: mErr } = await supabase
      .from('merchants')
      .select('id, status')
      .eq('id', session.merchantId)
      .maybeSingle();
    if (mErr || !merchant || merchant.status !== 'active') {
      return NextResponse.json({ ok: false, message: 'الحساب غير متاح.' }, { status: 403 });
    }

    // The offer must be assigned to THIS merchant.
    const { data: link } = await supabase
      .from('merchant_offers')
      .select('offer_id')
      .eq('merchant_id', merchant.id)
      .eq('offer_id', offerId)
      .maybeSingle();
    if (!link) {
      return NextResponse.json({ ok: false, message: 'العرض ده مش مربوط بحسابك.' }, { status: 403 });
    }

    const { data: offer, error: oErr } = await supabase
      .from('offers')
      .select('id, merchant_name, title_ar, discount_percent, tiers, is_active, claim_cooldown_hours')
      .eq('id', offerId)
      .maybeSingle();
    if (oErr || !offer) {
      return NextResponse.json({ ok: false, message: 'العرض مش موجود.' }, { status: 404 });
    }

    const { data: claims } = await supabase
      .from('offer_claims')
      .select('customer_name, user_id, device_hash, tier_index, discount_applied, free_hour, claimed_at')
      .eq('offer_id', offerId)
      .order('claimed_at', { ascending: true })
      .limit(500);

    // Visit number per user (account); legacy rows without a user_id
    // fall back to their device hash.
    const counts = new Map<string, number>();
    const numbered = (claims || []).map((c: any) => {
      const key = c.user_id ? `u:${c.user_id}` : `d:${c.device_hash}`;
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      return { ...c, visit_number: n };
    });
    const byTier: Record<number, number> = {};
    for (const c of numbered) {
      byTier[c.tier_index] = (byTier[c.tier_index] || 0) + 1;
    }

    const userIds = Array.from(new Set(numbered.map((c: any) => c.user_id).filter(Boolean)));
    const emailByUser = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: users } = await supabase.from('users').select('id, email').in('id', userIds);
      for (const u of users || []) {
        emailByUser.set(u.id, u.email || '');
      }
    }

    const list = numbered
      .slice(-100)
      .reverse()
      .map((c: any) => ({
        customer_name: c.customer_name ?? '',
        email: c.user_id ? (emailByUser.get(c.user_id) || '') : '',
        visit_number: c.visit_number,
        tier_index: c.tier_index,
        discount_applied: c.discount_applied,
        free_hour: c.free_hour,
        claimed_at: c.claimed_at,
      }));

    return NextResponse.json({
      ok: true,
      offer: {
        id: offer.id,
        merchant_name: offer.merchant_name,
        title_ar: offer.title_ar,
        discount_percent: offer.discount_percent,
        tiers: Array.isArray(offer.tiers) ? offer.tiers : [],
        is_active: offer.is_active,
        claim_cooldown_hours: offer.claim_cooldown_hours ?? 0,
      },
      claims: list,
      total: numbered.length,
      byTier: Object.entries(byTier).map(([tier_index, count]) => ({
        tier_index: Number(tier_index),
        count,
      })),
    });
  } catch (err) {
    console.error('Error in GET /api/partners/offers/[id]/claims:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تحميل المطالبات.' }, { status: 500 });
  }
}
