/**
 * عروض — روابط مسح QR الثابتة.
 *
 * كل عرض ليه رابط مسح واحد ثابت: {site}/scan/{offerId}. الـ QR اللي
 * بيتولد من الرابط ده هو هو في كل مكان بيتعرض فيه (صفحة المسؤول،
 * بوابة التجار partners) — نفس النص → نفس الكود، من غير ما يتغير.
 * العميل لما يمسح الكود (من كاميرا الموبايل أو من زر "الحصول علي
 * العرض" جوه التطبيق) بيوصل لصفحة المسح اللي بتسجل الزيارة.
 */

export function offerScanUrl(offerId: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://port-said-hub.site').replace(/\/$/, '');
  return `${base}/scan/${offerId}`;
}

/**
 * يفك حمولة QR ممسوحة ويرجع معرّف العرض، أو null لو مش رابط مسح صالح.
 * بيقبل رابط المسح الكامل أو معرّف العرض نفسه زي ما هو.
 */
export function parseOfferScanPayload(text: string): string | null {
  const t = (text || '').trim();
  if (!t) return null;
  try {
    const url = new URL(t);
    const m = url.pathname.match(/^\/scan\/([A-Za-z0-9-]+)\/?$/);
    if (m) return m[1];
  } catch {
    // مش رابط — جرّب كمعرّف مباشر.
  }
  if (/^[A-Za-z0-9-]{8,64}$/.test(t)) return t;
  return null;
}
