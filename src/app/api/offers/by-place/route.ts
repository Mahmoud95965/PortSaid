import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/offers/by-place?place_id=<id> — public: the active offers
 * of one place (for the offer badge on the place page).
 * No auth: offer text is public by design. Returns { ok, offers: [] }
 * when the place has no offers, or on any read failure.
 */
export async function GET(req: Request) {
  const empty = { ok: true, offers: [] };
  try {
    const url = new URL(req.url);
    const placeId = url.searchParams.get('place_id') || '';
    if (!placeId) return NextResponse.json(empty);

    const supabase = getSupabaseServer();
    if (!supabase) return NextResponse.json(empty);

    const { data, error } = await supabase
      .from('offers')
      .select('id, merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, claim_cooldown_hours, created_at')
      .eq('place_id', placeId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error || !Array.isArray(data)) return NextResponse.json(empty);

    return NextResponse.json({
      ok: true,
      offers: data.map((o: any) => ({
        id: o.id,
        merchant_name: o.merchant_name ?? '',
        title_ar: o.title_ar ?? '',
        description_ar: o.description_ar ?? null,
        discount_percent: Number(o.discount_percent) || 0,
        tiers: Array.isArray(o.tiers) ? o.tiers : [],
        place_id: o.place_id ?? null,
        claim_cooldown_hours: Number(o.claim_cooldown_hours) || 0,
        created_at: o.created_at ?? null,
      })),
    });
  } catch (err) {
    console.error('Error in GET /api/offers/by-place:', err);
    return NextResponse.json(empty);
  }
}
