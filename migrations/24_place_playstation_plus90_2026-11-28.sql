-- Migration 24 — بلايستيشن +90: محل جديد + عرض خصم 10% (28 Nov 2026)
-- البيانات من م/كريم عاطف (واتساب 28 Nov 22:51 EET):
-- صالة بلايستيشن في التعاونيات، حي الزهور — آخر شارع قهوة أم كلثوم،
-- بجانب قهوة بابا المجال. الأسعار: PS4 = 35 جنيه/الساعة، PS5 = 45 جنيه/الساعة.
-- خصم 10%. تليفون المحل: 01033562038.
-- الوصول: خط الـ5000 أو خط الزهور → انزل موقف خمس تلاف عند المؤمن بتاع
-- العطور، وادخل واسأل على شارع البلايستيشن، بعدها اسأل على قهوة بابا
-- المجال — المحل بجانب القهوة. ولو جاي من برّه بورسعيد انزل عند معصرة
-- فرغالي واسأل على نفس العنوان.
--
-- ⚠️ الإحداثيات مؤقتة: نقطة موقف التعاونيات من شبكة السرفيس في قاعدة
-- البيانات (31.248, 32.281) — الدبوس بيتظبط لما يوصل اللوكيشن الحقيقي
-- من كريم. المنيو والصور لسه ما وصلوش.
-- العرض مش مربوط بالمكان دلوقتي (place_id NULL) عمداً — عشان فحص
-- المسافة في المطالبة ما يرفضش عميل وهو جوه المحل لحد ما الدبوس
-- يتصحح؛ الربط بيتم بتحديث واحد لما اللوكيشن يوصل.
-- آمن: ALTER ... IF NOT EXISTS + INSERT ... ON CONFLICT (id) DO UPDATE
-- + عرض بـ WHERE NOT EXISTS (مفيش unique على merchant_name).

ALTER TABLE public.places ADD COLUMN IF NOT EXISTS phone TEXT;

INSERT INTO public.places
  (id, category_id, name_ar, area_ar, description_ar, latitude, longitude,
   visit_points, discount_percent, coupon_cost_points, commission_amount,
   maps_url, phone, status, is_demo)
VALUES
  ('30000000-0000-0000-0000-000000000199', 2, 'بلايستيشن +90', 'التعاونيات، حي الزهور',
   'بلايستيشن +90 — صالة بلايستيشن في التعاونيات، حي الزهور، آخر شارع قهوة أم كلثوم، بجانب قهوة بابا المجال. أسعار الساعة: بلايستيشن 4 بـ 35 جنيه، بلايستيشن 5 بـ 45 جنيه. الوصول: لو راكب خط الـ5000 أو خط الزهور انزل موقف خمس تلاف عند المؤمن بتاع العطور، وادخل واسأل على شارع البلايستيشن، بعدها اسأل على قهوة بابا المجال — المحل بجانب القهوة. ولو جاي من برّه بورسعيد انزل عند معصرة فرغالي واسأل على نفس العنوان. للتواصل: 01033562038.',
   31.248, 32.281, 20, 10, 40, 5.00,
   'https://www.google.com/maps/search/?api=1&query=%D8%A8%D9%84%D8%A7%D9%8A%D8%B3%D8%AA%D9%8A%D8%B4%D9%86%20%2B90%20%D8%A7%D9%84%D8%AA%D8%B9%D8%A7%D9%88%D9%86%D9%8A%D8%A7%D8%AA%20%D8%A7%D9%84%D8%B2%D9%87%D9%88%D8%B1%20%D8%A8%D9%88%D8%B1%D8%B3%D8%B9%D9%8A%D8%AF',
   '01033562038', 'active', FALSE)
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  area_ar = EXCLUDED.area_ar,
  description_ar = EXCLUDED.description_ar,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  discount_percent = EXCLUDED.discount_percent,
  maps_url = EXCLUDED.maps_url,
  phone = EXCLUDED.phone,
  status = EXCLUDED.status;

INSERT INTO public.offers
  (merchant_name, title_ar, description_ar, discount_percent, tiers, place_id, is_active)
SELECT '+90', 'عرض بلايستيشن +90 — خصم 10%',
  'صالة بلايستيشن في التعاونيات، حي الزهور — بلايستيشن 4 بـ 35 جنيه للساعة وبلايستيشن 5 بـ 45 جنيه للساعة. خصم 10% على الساعة.',
  10,
  '[{"label": "خصم 10% على الساعة", "discount": 10, "free_hour": false, "requires_photo": false}]'::jsonb,
  NULL, true
WHERE NOT EXISTS (SELECT 1 FROM public.offers WHERE merchant_name = '+90');
