-- Migration 22 — حد يومي للمطالبة بكل عرض (28 Nov 2026)
-- claim_cooldown_hours: أقل عدد ساعات بين مطالبتين من نفس الجهاز
-- لنفس العرض. 0 = مفيش حد يومي (بس مانع التكرار 10 دقايق).
-- الفلسطيني بس: 24 ساعة — العميل بيحصل على العرض مرة واحدة
-- في اليوم، ولو مسح الكود تاني في نفس اليوم بيتقاله إنه حصل
-- عليه بالفعل وإمتى يقدر يطالب تاني. باقي العروض 0 (من غير حد).
-- آمن: ADD COLUMN IF NOT EXISTS + UPDATE موجّه لصف واحد بس.
ALTER TABLE public.offers
ADD COLUMN IF NOT EXISTS claim_cooldown_hours INT NOT NULL DEFAULT 0
  CHECK (claim_cooldown_hours >= 0 AND claim_cooldown_hours <= 720);

UPDATE public.offers
SET claim_cooldown_hours = 24
WHERE merchant_name = 'الفلسطيني' AND claim_cooldown_hours = 0;
