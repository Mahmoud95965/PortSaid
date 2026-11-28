import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { getSupabaseServer } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp } from '@/lib/auth/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * POST /api/offers/claim — record a visit claimed by scanning the
 * merchant's QR code from inside the place.
 *
 * Body: { offer_id, device_id, customer_name, latitude?, longitude? }
 *
 * Privacy first: the customer needs NO account and sends NO personal
 * data beyond the name they type themselves at claim time — the name
 * is what the merchant sees (only the name) to verify the person in
 * the shop; the admin sees the full claim record. No phone, no email,
 * no location is ever stored. The only identifier for counting 1st /
 * 2nd / 3rd visits is a random device id generated on the customer's
 * own phone (localStorage) — the server stores only its SHA-256 hash,
 * never the raw id. The merchant never sees this table — only
 * aggregate counts and claimant names in the partners portal.
 *
 * Guards:
 * - Offer must exist and be active.
 * - 20 claims / 10 min per IP (rate limit, in-memory like the planner).
 * - Same device claiming the same offer twice within 10 minutes
 *   returns the earlier claim instead of consuming the next tier.
 * - When the offer is linked to a place, the customer must send their
 *   location and be inside the place's check-in radius — otherwise
 *   the QR photo alone is not enough to claim from outside the shop.
 *   Offers without a linked place (e.g. الفلسطيني) skip this check.
 * - The tier is picked from the visit count, capped at the last tier
 *   that does NOT require a photo+comment (that tier is earned by
 *   uploading a photo and a comment on the place page, not by scan).
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`offer-claim:${ip}`, 20, 600);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, message: 'محاولات كتير — جرّب تاني بعد شوية.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const offer_id = typeof body?.offer_id === 'string' ? body.offer_id.trim() : '';
    const device_id = typeof body?.device_id === 'string' ? body.device_id.trim() : '';
    const customer_name = typeof body?.customer_name === 'string' ? body.customer_name.trim().slice(0, 100) : '';
    const latitude = typeof body?.latitude === 'number' ? body.latitude : null;
    const longitude = typeof body?.longitude === 'number' ? body.longitude : null;

    if (!offer_id) {
      return NextResponse.json({ ok: false, message: 'معرّف العرض مطلوب.' }, { status: 400 });
    }
    if (!device_id || device_id.length < 8 || device_id.length > 128) {
      return NextResponse.json({ ok: false, message: 'معرّف الجهاز غير صالح.' }, { status: 400 });
    }
    if (!customer_name) {
      return NextResponse.json({ ok: false, message: 'اكتب اسمك عشان التاجر يتأكد منك في المحل.' }, { status: 400 });
    }

    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const offerRes = await supabase
      .from('offers')
      .select('id, merchant_name, title_ar, tiers, place_id, is_active, claim_cooldown_hours')
      .eq('id', offer_id)
      .maybeSingle();
    if (offerRes.error || !offerRes.data) {
      return NextResponse.json({ ok: false, message: 'العرض غير موجود.' }, { status: 404 });
    }
    const offer = offerRes.data;
    if (offer.is_active === false) {
      return NextResponse.json({ ok: false, message: 'العرض ده متوقف حالياً.' }, { status: 400 });
    }
    const tiers = Array.isArray(offer.tiers) ? offer.tiers : [];
    if (tiers.length === 0) {
      return NextResponse.json({ ok: false, message: 'العرض ده مفيهوش شرائح.' }, { status: 400 });
    }

    // Location guard for place-linked offers.
    if (offer.place_id) {
      const placeRes = await supabase
        .from('places')
        .select('latitude, longitude, checkin_radius_m')
        .eq('id', offer.place_id)
        .maybeSingle();
      if (!placeRes.error && placeRes.data) {
        const p = placeRes.data;
        if (latitude === null || longitude === null) {
          return NextResponse.json(
            { ok: false, message: 'فعّل الموقع عشان نتأكد إنك داخل المحل.' },
            { status: 400 }
          );
        }
        const radius = Number(p.checkin_radius_m) || 150;
        const dist = distanceMeters(latitude, longitude, Number(p.latitude), Number(p.longitude));
        if (dist > radius) {
          return NextResponse.json(
            { ok: false, message: 'لازم تكون داخل المحل عشان تحصل على العرض.' },
            { status: 403 }
          );
        }
      }
    }

    const device_hash = createHash('sha256').update(device_id).digest('hex');

    // Daily rule (per-offer): if this offer has a cooldown (e.g. 24h
    // for الفلسطيني), a device that claimed within the window is told
    // it already got the offer — and exactly when it can claim again.
    const cooldownHours = Number(offer.claim_cooldown_hours) || 0;
    if (cooldownHours > 0) {
      const since = new Date(Date.now() - cooldownHours * 3600 * 1000).toISOString();
      const lastRes = await supabase
        .from('offer_claims')
        .select('id, tier_index, discount_applied, free_hour, claimed_at')
        .eq('offer_id', offer_id)
        .eq('device_hash', device_hash)
        .gte('claimed_at', since)
        .order('claimed_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!lastRes.error && lastRes.data) {
        const r = lastRes.data;
        const tier = tiers[r.tier_index] ?? tiers[0];
        const next_claim_at = new Date(
          new Date(r.claimed_at).getTime() + cooldownHours * 3600 * 1000
        ).toISOString();
        return NextResponse.json({
          ok: true,
          already_claimed_today: true,
          next_claim_at,
          claim: {
            tier_index: r.tier_index,
            tier_label: tier?.label ?? '',
            discount: r.discount_applied,
            free_hour: r.free_hour,
          },
        });
      }
    }

    // 10-minute cooldown: same device + same offer → return the earlier claim.
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const recentRes = await supabase
      .from('offer_claims')
      .select('id, customer_name, tier_index, discount_applied, free_hour, claimed_at')
      .eq('offer_id', offer_id)
      .eq('device_hash', device_hash)
      .gte('claimed_at', tenMinAgo)
      .order('claimed_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!recentRes.error && recentRes.data) {
      const r = recentRes.data;
      const tier = tiers[r.tier_index] ?? tiers[0];
      return NextResponse.json({
        ok: true,
        already_claimed: true,
        claim: {
          tier_index: r.tier_index,
          tier_label: tier?.label ?? '',
          discount: r.discount_applied,
          free_hour: r.free_hour,
        },
      });
    }

    // Visit count for this device (all time) decides the tier.
    const countRes = await supabase
      .from('offer_claims')
      .select('*', { count: 'exact', head: true })
      .eq('offer_id', offer_id)
      .eq('device_hash', device_hash);
    const priorCount = countRes.count ?? 0;

    // Auto tiers = tiers that don't require a photo+comment.
    const autoIdx = tiers
      .map((t: any, i: number) => (t?.requires_photo === true ? -1 : i))
      .filter((i: number) => i >= 0);
    const tier_index = autoIdx.length > 0 ? autoIdx[Math.min(priorCount, autoIdx.length - 1)] : 0;
    const tier = tiers[tier_index];
    const discount = Number(tier?.discount) || 0;
    const free_hour = tier?.free_hour === true;

    const insertRes = await supabase
      .from('offer_claims')
      .insert({ offer_id, device_hash, customer_name, tier_index, discount_applied: discount, free_hour })
      .select('id, tier_index, discount_applied, free_hour, claimed_at')
      .single();
    if (insertRes.error) {
      console.error('Error inserting offer claim:', insertRes.error);
      return NextResponse.json({ ok: false, message: 'تعذر تسجيل الزيارة.' }, { status: 500 });
    }

    const photoTier = tiers.find((t: any) => t?.requires_photo === true) ?? null;
    return NextResponse.json({
      ok: true,
      already_claimed: false,
      claim: {
        tier_index,
        tier_label: tier?.label ?? '',
        discount,
        free_hour,
        visit_number: priorCount + 1,
        photo_tier: photoTier
          ? { label: photoTier.label, discount: Number(photoTier.discount) || 0, free_hour: photoTier.free_hour === true }
          : null,
      },
    });
  } catch (err) {
    console.error('Error in POST /api/offers/claim:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تسجيل الزيارة.' }, { status: 500 });
  }
}
