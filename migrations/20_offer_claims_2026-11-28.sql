-- Migration 20 — سجل المطالبة بالعروض عبر مسح QR (28 Nov 2026)
-- كل صف = زيارة موثقة لعميل مسح QR المحل من داخل المحل وطالب بالعرض.
-- الخصوصية أولاً: مفيش أي بيانات شخصية هنا — لا user_id ولا اسم
-- ولا تليفون ولا موقع. المعرّف الوحيد هو بصمة جهاز مجهولة
-- (SHA-256 لمعرف عشوائي بيتولد على جهاز العميل)، ودي اللي بيتحسب
-- بيها الزيارة الأولى/التانية/التالتة عشان الشريحة الصح.
-- التاجر بيشوف أرقام مجمعة بس (عدد المسحات لكل شريحة) — عمره ما
-- بيشوف صفوف الجدول ده ولا أي تفصيلة عن عميل بعينه.
-- آمن: CREATE TABLE IF NOT EXISTS + RLS من غير أي سياسة عامة
-- (القراءة والكتابة من الخادم بس عبر service-role).
CREATE TABLE IF NOT EXISTS public.offer_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  device_hash TEXT NOT NULL,
  tier_index INT NOT NULL DEFAULT 0,
  discount_applied INT NOT NULL DEFAULT 0,
  free_hour BOOLEAN NOT NULL DEFAULT false,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS offer_claims_offer_id_claimed_at_idx
  ON public.offer_claims (offer_id, claimed_at DESC);
CREATE INDEX IF NOT EXISTS offer_claims_offer_id_device_hash_idx
  ON public.offer_claims (offer_id, device_hash);

ALTER TABLE public.offer_claims ENABLE ROW LEVEL SECURITY;
-- لا توجد سياسات عامة عمداً: الخادم بس (service-role) يقرأ ويكتب.
