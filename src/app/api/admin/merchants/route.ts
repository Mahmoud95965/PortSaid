import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { getSupabaseServer } from '@/lib/supabase/server';
import { hashPasswordModern } from '@/lib/auth/password';
import { validateStrongPassword } from '@/lib/auth/admin';
import { revokeAllMerchantSessions } from '@/lib/auth/merchantSession';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * /api/admin/merchants — admin-only merchant account management.
 * Merchant accounts are created by the ADMIN ONLY (no merchant
 * self-registration): the admin sets the email + password, assigns
 * the offers the merchant may see, and can reset the password (which
 * revokes all the merchant's sessions), suspend/activate, or delete.
 *
 * GET — list all merchants with their assigned offers.
 * POST — { name, email, password, offer_ids?[] }.
 * PATCH — { id, name?, email?, password? (reset + revoke), status?, offer_ids? (replace) }.
 * DELETE — ?id=...
 * Passwords are validated with the same strong policy as the admin
 * (12+ chars, lower/upper/digit/symbol) and stored salted scrypt.
 * Responses never include password_hash.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicMerchant(m: any, offers: any[]) {
  return {
    id: m.id,
    name: m.name,
    email: m.email,
    status: m.status,
    offers,
    created_at: m.created_at ?? null,
  };
}

export async function GET() {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ ok: false, message: 'غير مصرح.' }, { status: 403 });
    }
    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const { data: merchants, error } = await supabase
      .from('merchants')
      .select('id, name, email, status, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      console.error('Error in GET /api/admin/merchants:', error);
      return NextResponse.json({ ok: true, merchants: [] });
    }

    const ids = (merchants || []).map((m: any) => m.id);
    let linksByMerchant: Record<string, string[]> = {};
    let offersById: Record<string, any> = {};
    if (ids.length > 0) {
      const linksRes = await supabase
        .from('merchant_offers')
        .select('merchant_id, offer_id')
        .in('merchant_id', ids);
      if (!linksRes.error && Array.isArray(linksRes.data)) {
        const offerIds = Array.from(new Set(linksRes.data.map((l: any) => l.offer_id)));
        for (const l of linksRes.data) {
          (linksByMerchant[l.merchant_id] ||= []).push(l.offer_id);
        }
        if (offerIds.length > 0) {
          const offersRes = await supabase
            .from('offers')
            .select('id, merchant_name, title_ar')
            .in('id', offerIds);
          if (!offersRes.error && Array.isArray(offersRes.data)) {
            for (const o of offersRes.data) offersById[o.id] = o;
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      merchants: (merchants || []).map((m: any) =>
        publicMerchant(
          m,
          (linksByMerchant[m.id] || []).map((oid: string) => offersById[oid]).filter(Boolean)
        )
      ),
    });
  } catch (err) {
    console.error('Error in GET /api/admin/merchants:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تحميل التجار.' }, { status: 500 });
  }
}

async function validateOfferIds(supabase: any, offer_ids: any): Promise<string[] | null> {
  if (!Array.isArray(offer_ids)) return [];
  const ids = Array.from(new Set(offer_ids.filter((x: any) => typeof x === 'string' && x.trim() !== '')));
  if (ids.length === 0) return [];
  if (ids.length > 50) return null;
  const { data, error } = await supabase.from('offers').select('id').in('id', ids);
  if (error || !Array.isArray(data) || data.length !== ids.length) return null;
  return ids;
}

export async function POST(req: Request) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ ok: false, message: 'غير مصرح.' }, { status: 403 });
    }
    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!name || name.length > 200) {
      return NextResponse.json({ ok: false, message: 'اسم التاجر مطلوب (حتى 200 حرف).' }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ ok: false, message: 'إيميل غير صالح.' }, { status: 400 });
    }
    const pwErr = validateStrongPassword(password);
    if (pwErr) {
      return NextResponse.json({ ok: false, message: pwErr }, { status: 400 });
    }
    const offerIds = await validateOfferIds(supabase, body?.offer_ids);
    if (offerIds === null) {
      return NextResponse.json({ ok: false, message: 'في عروض مختارة غير موجودة.' }, { status: 400 });
    }

    const existing = await supabase.from('merchants').select('id').eq('email', email).maybeSingle();
    if (existing.data) {
      return NextResponse.json({ ok: false, message: 'الإيميل ده مسجل لتاجر تاني.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('merchants')
      .insert({ name, email, password_hash: hashPasswordModern(password), status: 'active' })
      .select('id, name, email, status, created_at')
      .single();
    if (error || !data) {
      console.error('Error creating merchant:', error);
      return NextResponse.json({ ok: false, message: 'تعذر إنشاء حساب التاجر.' }, { status: 500 });
    }

    if (offerIds.length > 0) {
      await supabase
        .from('merchant_offers')
        .insert(offerIds.map((oid: string) => ({ merchant_id: data.id, offer_id: oid })));
    }

    return NextResponse.json({ ok: true, merchant: publicMerchant(data, []) });
  } catch (err) {
    console.error('Error in POST /api/admin/merchants:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء إنشاء حساب التاجر.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ ok: false, message: 'غير مصرح.' }, { status: 403 });
    }
    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!id) {
      return NextResponse.json({ ok: false, message: 'معرّف التاجر مطلوب.' }, { status: 400 });
    }

    const current = await supabase
      .from('merchants')
      .select('id, name, email, status')
      .eq('id', id)
      .maybeSingle();
    if (!current.data) {
      return NextResponse.json({ ok: false, message: 'التاجر غير موجود.' }, { status: 404 });
    }

    const patch: any = {};
    if (typeof body?.name === 'string' && body.name.trim() !== '') {
      if (body.name.trim().length > 200) {
        return NextResponse.json({ ok: false, message: 'اسم التاجر طويل.' }, { status: 400 });
      }
      patch.name = body.name.trim();
    }
    if (typeof body?.email === 'string' && body.email.trim() !== '') {
      const email = body.email.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) {
        return NextResponse.json({ ok: false, message: 'إيميل غير صالح.' }, { status: 400 });
      }
      const dup = await supabase.from('merchants').select('id').eq('email', email).neq('id', id).maybeSingle();
      if (dup.data) {
        return NextResponse.json({ ok: false, message: 'الإيميل ده مسجل لتاجر تاني.' }, { status: 400 });
      }
      patch.email = email;
    }
    let resetPassword = false;
    if (typeof body?.password === 'string' && body.password !== '') {
      const pwErr = validateStrongPassword(body.password);
      if (pwErr) {
        return NextResponse.json({ ok: false, message: pwErr }, { status: 400 });
      }
      patch.password_hash = hashPasswordModern(body.password);
      resetPassword = true;
    }
    if (body?.status === 'active' || body?.status === 'suspended') {
      patch.status = body.status;
    }

    let offerIds: string[] | null = null;
    if (body?.offer_ids !== undefined) {
      offerIds = await validateOfferIds(supabase, body.offer_ids);
      if (offerIds === null) {
        return NextResponse.json({ ok: false, message: 'في عروض مختارة غير موجودة.' }, { status: 400 });
      }
    }

    if (Object.keys(patch).length === 0 && offerIds === null) {
      return NextResponse.json({ ok: false, message: 'مفيش حاجة تتعدل.' }, { status: 400 });
    }

    if (Object.keys(patch).length > 0) {
      patch.updated_at = new Date().toISOString();
      const { error } = await supabase.from('merchants').update(patch).eq('id', id);
      if (error) {
        console.error('Error updating merchant:', error);
        return NextResponse.json({ ok: false, message: 'تعذر تعديل التاجر.' }, { status: 500 });
      }
    }
    if (offerIds !== null) {
      await supabase.from('merchant_offers').delete().eq('merchant_id', id);
      if (offerIds.length > 0) {
        await supabase
          .from('merchant_offers')
          .insert(offerIds.map((oid: string) => ({ merchant_id: id, offer_id: oid })));
      }
    }
    // Resetting the password or suspending kills every live session.
    if (resetPassword || patch.status === 'suspended') {
      await revokeAllMerchantSessions(id);
    }

    const { data } = await supabase
      .from('merchants')
      .select('id, name, email, status, created_at')
      .eq('id', id)
      .maybeSingle();
    return NextResponse.json({ ok: true, merchant: data ? publicMerchant(data, []) : null });
  } catch (err) {
    console.error('Error in PATCH /api/admin/merchants:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء تعديل التاجر.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const admin = await getAdminSession();
    if (!admin) {
      return NextResponse.json({ ok: false, message: 'غير مصرح.' }, { status: 403 });
    }
    const supabase = getSupabaseServer();
    if (!supabase) {
      return NextResponse.json({ ok: false, message: 'قاعدة البيانات غير متاحة.' }, { status: 503 });
    }
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ ok: false, message: 'معرّف التاجر مطلوب.' }, { status: 400 });
    }
    const { error } = await supabase.from('merchants').delete().eq('id', id);
    if (error) {
      console.error('Error deleting merchant:', error);
      return NextResponse.json({ ok: false, message: 'تعذر حذف التاجر.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/admin/merchants:', err);
    return NextResponse.json({ ok: false, message: 'حدث خطأ أثناء حذف التاجر.' }, { status: 500 });
  }
}
