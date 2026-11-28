-- Migration 18: عروض وخصومات التجار (صفحة "العروض والخصومات")
-- 2026-11-28
--
-- صفحة جديدة في الموقع بتعرض العروض والخصومات الحقيقية بس — يعني المحلات
-- اللي عندها عرض متفق عليه فعلاً، مش كل الأماكن. كل الأماكن الـ186
-- المستوردة واخدة discount_percent=10 افتراضي من الاستيراد، فماينفعش
-- نستخدم حقل الخصم ده كفلتر — لازم جدول عروض صريح.
--
-- كل عرض مربوط بمحل (place_id) أو مستقل باسم تاجر (merchant_name) لحد ما
-- المحل يتضاف لقاعدة البيانات. الشروط (المستويات) بتتخزن JSONB عشان
-- العرض الواحد ممكن يكون ليه أكتر من مستوى (زي عرض الفلسطيني: أول
-- زيارة 20%، تاني زيارة 20%، تالت زيارة خلال شهر 20% + ساعة مجاني،
-- وتالت زيارة + صورة وكومنت 30% + ساعة مجاني).
--
-- الأمان: RLS مفعّل ومن غير أي سياسة عامة — القراءة العامة بتم عن طريق
-- GET /api/offers بس (بيستخدم service role وبيعرض العروض النشطة بس).
-- الكتابة للإدارة بس عن طريق service role (لسه مفيش واجهة إدارة للعروض
-- — الإضافة حالياً من SQL مباشرة).

CREATE TABLE IF NOT EXISTS public.offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- ملحوظة: places.id من نوع TEXT في قاعدة البيانات الحية (مش UUID زي
  -- ما migration 01 بتقول — والـ RPCs الحية نفسها بتاخد p_place_id TEXT).
  place_id TEXT REFERENCES public.places(id) ON DELETE SET NULL,
  merchant_name TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  discount_percent INT NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_offers_active_created
  ON public.offers (is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_offers_place
  ON public.offers (place_id) WHERE place_id IS NOT NULL;

ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;

-- لا سياسات عامة: القراءة والكتابة من الخادم (service role) فقط.
-- (سياسات SELECT العامة اتشالت عمداً — زي feedback بعد migration 16.)

-- Seed: عرض الفلسطيني — أول عرض حقيقي متفق عليه (Mahmoud 28 Nov 2026).
-- المحل نفسه لسه مش في جدول places، فالعرض مستقل باسم التاجر لحد ما
-- يتضاف المحل ويتربط بالـ place_id.
INSERT INTO public.offers (merchant_name, title_ar, discount_percent, tiers, is_active)
SELECT
  'الفلسطيني',
  'عرض الفلسطيني — خصومات الزيارات',
  20,
  '[
    {"label": "زيارة المكان أول مرة", "discount": 20, "free_hour": false, "requires_photo": false},
    {"label": "زيارة المكان تاني مرة", "discount": 20, "free_hour": false, "requires_photo": false},
    {"label": "زيارة المكان لتالت مرة خلال شهر", "discount": 20, "free_hour": true, "requires_photo": false},
    {"label": "زيارة المكان لتالت مرة خلال شهر + تصوير صورة للمكان ورفعها على الموقع في صفحة المحل وكتابة كومنت عن المحل", "discount": 30, "free_hour": true, "requires_photo": true}
  ]'::jsonb,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.offers
  WHERE merchant_name = 'الفلسطيني'
    AND title_ar = 'عرض الفلسطيني — خصومات الزيارات'
);
