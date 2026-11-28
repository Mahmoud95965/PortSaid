-- Migration 19 — وصف خدمة مقدم العرض (28 Nov 2026)
-- يضيف حقل وصف عربي للعرض: مقدم العرض بيقدم إيه بالظبط
-- (مثال: كافيه، مطعم أسماك، قاعة ألعاب...). اختياري، بيظهر في
-- صفحة العروض وبيتعدل من تبويب العروض في صفحة المسؤول.
-- آمن: ADD COLUMN IF NOT EXISTS، مفيش تغيير على البيانات الحالية.
ALTER TABLE public.offers
ADD COLUMN IF NOT EXISTS description_ar TEXT;
