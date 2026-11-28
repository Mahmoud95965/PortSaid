import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';
import { getMerchantSession } from '@/lib/auth/merchantSession';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/partners/me — the logged-in merchant's own data only.
 *
 * The merchant id comes ONLY from the sealed session cookie — never
 * from the request — so a merchant can never open another merchant's
 * page or data. Response: the merchant's profile + their assigned
 * offers (via merchant_offers) + per-offer claim stats: total claims,
 * claims per tier, and the 10 most recent claims.
 *
 * Privacy: each claim shows the customer's name AND email (+ the
 * tier and date the merchant needs to honour the discount) —
 * Mahmoud approved showing the email to the merchant on 29 Nov
 * 2026 (the earlier name-only rule from PR #51 was lifted by him).
 * No phone and no device identifier is ever returned to the
 * merchant. The email is looked up from the users table via the
 * claim's user_id; legacy claims without a user_id show no email.
 */
export async function GET() {
  try {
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
      .select('id, name, email, status')
      .eq('id', session.merchantId)
      .maybeSingle();
    if (mErr || !merchant || merchant.status !== 'active') {
      return NextResponse.json({ ok: false, message: 'الحساب غير متاح.' }, { status: 403 });
    }

    const { data: links, error: lErr } = await supabase
      .from('merchant_offers')
      .select('offer_id')
      .eq('merchant_id', merchant.id);
    if (lErr) {
      console.error('Error loading merchant offers:', lErr);
      return NextResponse.json({
        ok: true,
        merchant: { id: merchant.id, name: merchant.name, email: merchant.email },
        offers: [],
      });
    }
    const offerIds = (links || []).map((l: any) => l.offer_id);
    if (offerIds.length === 0) {
      return NextResponse.json({
        ok: true,
        merchant: { id: merchant.id, name: merchant.name, email: merchant.email },
        offers: [],
      });
    }

    const { data: offers, error: oErr } = await supabase
      .from('offers')
      .select('id, merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active, claim_cooldown_hours, created_at')
      .in('id', offerIds)
      .order('created_at', { ascending: false });
    if (oErr) {
      console.error('Error loading offers for merchant:', oErr);
      return NextResponse.json({
        ok: true,
        merchant: { id: merchant.id, name: merchant.name, email: merchant.email },
        offers: [],
      });
    }

    // Claims per offer — stats + recent claimants (name + email).
    const offersWithStats = [];
    for (const offer of offers || []) {
      const { data: claims } = await supabase
        .from('offer_claims')
        .select('customer_name, user_id, device_hash, tier_index, discount_applied, free_hour, claimed_at')
        .eq('offer_id', offer.id)
        .order('claimed_at', { ascending: true })
        .limit(500);

      // Visit number per user (account); legacy rows without a
      // user_id fall back to their device hash.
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
      // Claimant emails via the users table (one lookup per offer).
      const userIds = Array.from(new Set(numbered.map((c: any) => c.user_id).filter(Boolean)));
      const emailByUser = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: users } = await supabase
          .from('users')
          .select('id, email')
          .in('id', userIds);
        for (const u of users || []) {
          emailByUser.set(u.id, u.email || '');
        }
      }
      const recent = numbered
        .slice(-10)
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

      offersWithStats.push({
        id: offer.id,
        merchant_name: offer.merchant_name,
        title_ar: offer.title_ar,
        description_ar: offer.description_ar ?? null,
        discount_percent: offer.discount_percent,
        tiers: Array.isArray(offer.tiers) ? offer.tiers : [],
        place_id: offer.place_id ?? null,
        is_active: offer.is_active,
        claim_cooldown_hours: offer.claim_cooldown_hours ?? 0,
        stats: {
          total: numbered.length,
          byTier: Object.entries(byTier).map(([tier_index, count]) => ({
            tier_index: Number(tier_index),
            count,
          })),
          recent,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      merchant: { id: merchant.id, name: merchant.name, email: merchant.email },
      offers: offersWithStats,
    });
  } catch (err) {
    console.error('Error in GET /api/partners/me:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تحميل بياناتك.' }, { status: 500 });
  }
}
