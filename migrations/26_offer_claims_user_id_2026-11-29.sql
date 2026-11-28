-- Migration 26 — المطالبة بالعرض بالحساب (الإيميل) بدل الجهاز (29 Nov 2026)
--
-- التغيير (Mahmoud 29 Nov 2026 00:54 EET): عدّ الزيارات بقى بحساب
-- العميل (الإيميل) مش بالجهاز — عشان نفس الشخص لو مسح من موبايل
-- تاني أو متصفح تاني يتحسب صح، ومن غير ما يكتب أي حاجة (الاسم
-- والإيميل بيتاخدوا من حسابه تلقائي).
--
-- الخصوصية: الإيميل نفسه مش بيتخزن في جدول المطالبات ومش بيظهر
-- للتاجر أبداً — اللي بيتخزن هو user_id (مفتاح الحساب) + الاسم
-- (اللي التاجر بيشوفه بس). الإيميل موجود في جدول users بس، والتاجر
-- مالوش أي وصول ليه. الصفوف القديمة (device_hash من غير user_id)
-- بتفضل زي ما هي للتاريخ.
ALTER TABLE public.offer_claims
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_offer_claims_user
ON public.offer_claims (offer_id, user_id);
