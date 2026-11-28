import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { getSupabaseServer } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/offers/claims?offer_id=... — admin-only.
 *
 * Full claim records for one offer: the admin sees ALL the data
 * (customer name, visit number, tier, discount, date). The merchant
 * in the partners portal sees only the claimant's name (+ the tier
 * they need to honour) — never anything else.
 *
 * Response: { ok: true, claims: [{ id, customer_name, visit_number,
 * tier_index, discount_applied, free_hour, claimed_at }], total }
 * — newest first, latest 100. visit_number is computed per user
 * (1st / 2nd / 3rd claim of the same account) so the admin can see
 * which visit each claim was; legacy rows without a user_id fall
 * back to their device hash.
 */
export async function GET(req: Request) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ ok: false, message: 'غير مصرح.' }, { status: 403 });
    }
    const url = new URL(req.url);
    const offer_id = url.searchParams.get('offer_id') || '';
    if (!offer_id) {
      return NextResponse.json({ ok: false, message: 'معرّف العرض مطلوب.' }, { status: 400 });
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const { data, error } = await supabase
      .from('offer_claims')
      .select('id, customer_name, user_id, device_hash, tier_index, discount_applied, free_hour, claimed_at')
      .eq('offer_id', offer_id)
      .order('claimed_at', { ascending: false })
      .limit(100);
    if (error) {
      console.error('Error in GET /api/admin/offers/claims:', error);
      return NextResponse.json({ ok: true, claims: [], total: 0 });
    }

    // Visit number per user (account): count chronologically per
    // user_id; legacy rows without a user_id fall back to device_hash.
    const counts = new Map<string, number>();
    const withVisit = (data || []).slice().reverse().map((c: any) => {
      const key = c.user_id ? `u:${c.user_id}` : `d:${c.device_hash}`;
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      return { ...c, visit_number: n };
    }).reverse();

    const claims = withVisit.map((c: any) => ({
      id: c.id,
      customer_name: c.customer_name ?? '',
      visit_number: c.visit_number,
      tier_index: c.tier_index,
      discount_applied: c.discount_applied,
      free_hour: c.free_hour,
      claimed_at: c.claimed_at,
    }));

    return NextResponse.json({ ok: true, claims, total: claims.length });
  } catch (err) {
    console.error('Error in GET /api/admin/offers/claims:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تحميل المطالبات.' }, { status: 500 });
  }
}
