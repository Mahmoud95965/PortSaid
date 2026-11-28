import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// مهم: لازم dynamic — من غيره Next بيعتبر الـ GET ده static وبيحفظ
// الرد من وقت الـ build. لو الجدول ماكانش موجود لسه وقت الـ build،
///api/offers هيفضل يرجع قائمة فاضية حتى بعد ما العروض تتضاف.
//
// ⚠️ درس 29 Nov 2026: `force-dynamic` لوحده ما كانش كفاية — الرد
// اللي اتنشر فضل بيرجع عرض الفلسطيني حتى بعد ما اتحذف من قاعدة
// البيانات، يعني الـ build كان بيحفظ نسخة static. عشان كده الـ handler
// دلوقتي بيقرأ req.url (dynamic API) — أي route بيستخدم الـ request
// مبيتعرّضش للـ prerender أبداً — ومعاه revalidate = 0.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/offers — public list of active merchant offers.
 *
 * Shows ONLY real, agreed offers (rows in the offers table with
 * is_active=true) — not the generic 10% the 186 imported places all
 * carry in discount_percent. No auth: the data is public by design
 * (offer text the merchant agreed to show). Missing table or any read
 * failure returns an empty list, not a crash.
 *
 * Response: { ok: true, offers: [{ id, merchant_name, title_ar,
 * description_ar, discount_percent, tiers, place_id, created_at }] } — newest first.
 * Tier shape: { label, discount, free_hour, requires_photo }.
 */
export async function GET(req: Request) {
  // قراءة الـ URL بتخلّي الـ route dynamic بالضرورة (من غيرها
  // الـ build بيحفظ الرد — شوف التعليق فوق).
  void new URL(req.url).searchParams.get('t');

  const empty = { ok: true, offers: [] };
  try {
    const supabase = getSupabaseServer();
    if (!supabase) return NextResponse.json(empty);

    const { data, error } = await supabase
      .from('offers')
      .select('id, merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, claim_cooldown_hours, created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(100);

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
    console.error('Error in GET /api/offers:', err);
    return NextResponse.json(empty);
  }
}
