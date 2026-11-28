-- Migration 23 — حسابات التجار لبوابة partners (28 Nov 2026)
-- كل تاجر ليه حساب بإيميل وكلمة سر بيعيّنها المسؤول بس (من صفحة
-- المسؤول — مفيش تسجيل ذاتي). كلمة السر بتتخزن scrypt زي حسابات
-- المستخدمين (hashPasswordModern)، والجلسة مختومة HMAC في كوكي
-- httpOnly مع رقم إصدار في قاعدة البيانات (merchants.session_version)
-- عشان تغيير كلمة السر أو الإيقاف يبطل كل الجلسات فوراً.
-- التاجر بيشوف عروضه بس (merchant_offers) ومطالباتها بس — وكل طلب
-- للخادم بيتأكد إن الـ merchant_id من الجلسة، مش من العميل.
-- آمن: CREATE TABLE IF NOT EXISTS + RLS من غير أي سياسة عامة
-- (القراءة والكتابة من الخادم بس عبر service-role).
CREATE TABLE IF NOT EXISTS public.merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  session_version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS merchants_email_idx ON public.merchants (lower(email));
ALTER TABLE public.merchants ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.merchant_offers (
  merchant_id UUID NOT NULL REFERENCES public.merchants(id) ON DELETE CASCADE,
  offer_id UUID NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (merchant_id, offer_id)
);

CREATE INDEX IF NOT EXISTS merchant_offers_offer_id_idx ON public.merchant_offers (offer_id);
ALTER TABLE public.merchant_offers ENABLE ROW LEVEL SECURITY;
-- لا توجد سياسات عامة عمداً: الخادم بس (service-role) يقرأ ويكتب.
