import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { getSupabaseServer } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// لازم dynamic — من غيره Next بيعتبر الـ GET ده static وبيحفظ الرد
// من وقت الـ build، فالعروض الجديدة ما تظهرش في المسؤول.
export const dynamic = 'force-dynamic';

type TierInput = {
  label: string;
  discount: number;
  free_hour: boolean;
  requires_photo: boolean;
};

function validateOffer(body: any): { ok: true; value: {
  merchant_name: string;
  title_ar: string;
  description_ar: string | null;
  discount_percent: number;
  tiers: TierInput[];
  place_id: string | null;
  is_active: boolean;
  claim_cooldown_hours: number;
} } | { ok: false; message: string } {
  const merchant_name = typeof body?.merchant_name === 'string' ? body.merchant_name.trim() : '';
  const title_ar = typeof body?.title_ar === 'string' ? body.title_ar.trim() : '';
  if (!merchant_name || merchant_name.length > 200) {
    return { ok: false, message: 'اسم التاجر مطلوب (حتى 200 حرف).' };
  }
  if (!title_ar || title_ar.length > 300) {
    return { ok: false, message: 'عنوان العرض مطلوب (حتى 300 حرف).' };
  }
  const description_ar =
    typeof body?.description_ar === 'string' && body.description_ar.trim() !== ''
      ? body.description_ar.trim().slice(0, 1000)
      : null;
  const discount_percent = Number(body?.discount_percent);
  if (!Number.isInteger(discount_percent) || discount_percent < 0 || discount_percent > 100) {
    return { ok: false, message: 'نسبة الخصم لازم تكون رقم صحيح بين 0 و 100.' };
  }
  const rawTiers = body?.tiers;
  if (!Array.isArray(rawTiers) || rawTiers.length === 0 || rawTiers.length > 10) {
    return { ok: false, message: 'لازم تضيف شريحة واحدة على الأقل (حتى 10 شرائح).' };
  }
  const tiers: TierInput[] = [];
  for (const t of rawTiers) {
    const label = typeof t?.label === 'string' ? t.label.trim() : '';
    const discount = Number(t?.discount);
    if (!label || label.length > 300) {
      return { ok: false, message: 'كل شريحة لازم يكون ليها وصف (حتى 300 حرف).' };
    }
    if (!Number.isInteger(discount) || discount < 0 || discount > 100) {
      return { ok: false, message: 'خصم كل شريحة لازم يكون رقم صحيح بين 0 و 100.' };
    }
    tiers.push({
      label,
      discount,
      free_hour: t?.free_hour === true,
      requires_photo: t?.requires_photo === true,
    });
  }
  const place_id =
    typeof body?.place_id === 'string' && body.place_id.trim() !== ''
      ? body.place_id.trim()
      : null;
  const is_active = body?.is_active !== false;
  const claim_cooldown_hours =
    typeof body?.claim_cooldown_hours === 'number' && Number.isFinite(body.claim_cooldown_hours)
      ? Math.max(0, Math.min(720, Math.floor(body.claim_cooldown_hours)))
      : 0;
  return { ok: true, value: { merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active, claim_cooldown_hours } };
}

async function assertAdmin() {
  const adminSession = await getAdminSession();
  if (!adminSession) {
    return NextResponse.json(
      { ok: false, message: 'غير مصرح بالدخول. هذه المنطقة مخصصة للمسؤول فقط.' },
      { status: 403 }
    );
  }
  return null;
}

/**
 * GET /api/admin/offers — admin-only list of ALL offers (active + inactive).
 * Query params: ?active=true|false|all (default all).
 * Returns the latest 100 rows (newest first) with the linked place name
 * (when place_id is set) plus total/active counts.
 *
 * POST /api/admin/offers — admin-only create.
 * Body: { merchant_name, title_ar, description_ar?, discount_percent, tiers[], place_id?, is_active? }
 *
 * PATCH /api/admin/offers — admin-only update (partial allowed).
 * Body: { id, ...fields } — is_active alone toggles visibility.
 *
 * DELETE /api/admin/offers?id=... — admin-only delete.
 *
 * Access: ONLY the single admin account (portsaidhub@gmail.com).
 * The offers table has RLS enabled with no public policies, so the
 * browser never reads it directly — only these server routes do.
 */
export async function GET(req: Request) {
  try {
    const denied = await assertAdmin();
    if (denied) return denied;

    const empty = { ok: true, offers: [], counts: { total: 0, active: 0 } };
    const supabase = getSupabaseServer();
    if (!supabase) return NextResponse.json(empty);

    const url = new URL(req.url);
    const activeParam = url.searchParams.get('active');
    const activeFilter = activeParam === 'true' ? true : activeParam === 'false' ? false : null;

    try {
      let rowsQuery = supabase
        .from('offers')
        .select('id, merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active, claim_cooldown_hours, created_at, updated_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (activeFilter !== null) rowsQuery = rowsQuery.eq('is_active', activeFilter);

      const [rowsRes, totalRes, activeRes] = await Promise.all([
        rowsQuery,
        supabase.from('offers').select('*', { count: 'exact', head: true }),
        supabase.from('offers').select('*', { count: 'exact', head: true }).eq('is_active', true),
      ]);

      if (rowsRes.error) throw rowsRes.error;
      const rows = Array.isArray(rowsRes.data) ? rowsRes.data : [];

      // Linked place names — separate lookup (places.id is TEXT live).
      const placeIds = Array.from(new Set(rows.map((r: any) => r.place_id).filter(Boolean)));
      let placesById: Record<string, string> = {};
      if (placeIds.length > 0) {
        const placesRes = await supabase.from('places').select('id, name_ar').in('id', placeIds);
        if (!placesRes.error && Array.isArray(placesRes.data)) {
          for (const p of placesRes.data) {
            placesById[p.id] = p.name_ar ?? null;
          }
        }
      }

      // Claims count per offer (admin sees how many visits each offer got).
      let claimsCount: Record<string, number> = {};
      try {
        const ids = rows.map((r: any) => r.id);
        if (ids.length > 0) {
          const claimsRes = await supabase
            .from('offer_claims')
            .select('offer_id')
            .in('offer_id', ids);
          if (!claimsRes.error && Array.isArray(claimsRes.data)) {
            for (const c of claimsRes.data) {
              claimsCount[c.offer_id] = (claimsCount[c.offer_id] || 0) + 1;
            }
          }
        }
      } catch {}

      const offers = rows.map((r: any) => ({
        id: r.id,
        merchant_name: r.merchant_name,
        title_ar: r.title_ar,
        description_ar: r.description_ar ?? null,
        discount_percent: r.discount_percent,
        tiers: Array.isArray(r.tiers) ? r.tiers : [],
        place_id: r.place_id,
        place_name: r.place_id ? placesById[r.place_id] ?? null : null,
        is_active: r.is_active,
        claim_cooldown_hours: r.claim_cooldown_hours ?? 0,
        claims_count: claimsCount[r.id] || 0,
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));

      return NextResponse.json({
        ok: true,
        offers,
        counts: { total: totalRes.count ?? rows.length, active: activeRes.count ?? 0 },
      });
    } catch {
      // Missing offers table (or any read failure) — empty list, not a crash.
      return NextResponse.json(empty);
    }
  } catch (err) {
    console.error('Error in GET /api/admin/offers:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء جلب العروض.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const denied = await assertAdmin();
    if (denied) return denied;

    const body = await req.json().catch(() => ({}));
    const validated = validateOffer(body);
    if (!validated.ok) {
      return NextResponse.json({ ok: false, message: validated.message }, { status: 400 });
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    if (validated.value.place_id) {
      const placeRes = await supabase
        .from('places')
        .select('id')
        .eq('id', validated.value.place_id)
        .maybeSingle();
      if (placeRes.error || !placeRes.data) {
        return NextResponse.json({ ok: false, message: 'المحل المختار غير موجود.' }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from('offers')
      .insert(validated.value)
      .select('id, merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active, claim_cooldown_hours, created_at')
      .single();

    if (error) {
      console.error('Error creating offer:', error);
      return NextResponse.json({ ok: false, message: 'تعذر حفظ العرض.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, offer: data });
  } catch (err) {
    console.error('Error in POST /api/admin/offers:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء حفظ العرض.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const denied = await assertAdmin();
    if (denied) return denied;

    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    if (!id) {
      return NextResponse.json({ ok: false, message: 'معرّف العرض مطلوب.' }, { status: 400 });
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    // Partial update: only the fields the admin actually sent.
    const patch: Record<string, any> = {};
    const has = (k: string) => body?.[k] !== undefined;

    if (has('is_active')) {
      patch.is_active = body.is_active === true;
    }
    if (has('merchant_name') || has('title_ar') || has('description_ar') || has('discount_percent') || has('tiers') || has('place_id') || has('claim_cooldown_hours')) {
      // Any content field present → validate the full content set.
      const currentRes = await supabase
        .from('offers')
        .select('merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active, claim_cooldown_hours')
        .eq('id', id)
        .maybeSingle();
      if (currentRes.error || !currentRes.data) {
        return NextResponse.json({ ok: false, message: 'العرض غير موجود.' }, { status: 404 });
      }
      const merged = { ...currentRes.data, ...body };
      const validated = validateOffer(merged);
      if (!validated.ok) {
        return NextResponse.json({ ok: false, message: validated.message }, { status: 400 });
      }
      Object.assign(patch, validated.value);
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ ok: false, message: 'مفيش حاجة تتعدل.' }, { status: 400 });
    }

    if (patch.place_id) {
      const placeRes = await supabase.from('places').select('id').eq('id', patch.place_id).maybeSingle();
      if (placeRes.error || !placeRes.data) {
        return NextResponse.json({ ok: false, message: 'المحل المختار غير موجود.' }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from('offers')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id, merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active, claim_cooldown_hours, created_at, updated_at')
      .maybeSingle();

    if (error) {
      console.error('Error updating offer:', error);
      return NextResponse.json({ ok: false, message: 'تعذر تحديث العرض.' }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ ok: false, message: 'العرض غير موجود.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, offer: data });
  } catch (err) {
    console.error('Error in PATCH /api/admin/offers:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تحديث العرض.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const denied = await assertAdmin();
    if (denied) return denied;

    const url = new URL(req.url);
    const id = (url.searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ ok: false, message: 'معرّف العرض مطلوب.' }, { status: 400 });
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const { data, error } = await supabase
      .from('offers')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();

    if (error) {
      console.error('Error deleting offer:', error);
      return NextResponse.json({ ok: false, message: 'تعذر حذف العرض.' }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ ok: false, message: 'العرض غير موجود.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/admin/offers:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء حذف العرض.' }, { status: 500 });
  }
}
