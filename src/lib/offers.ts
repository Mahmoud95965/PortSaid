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

/** نص قاعدة المطالبة: 0 = من غير حد، 24 = مرة واحدة في اليوم، 48 = مرة كل يومين. */
export function formatCooldownArabic(hours: number): string {
  if (!hours || hours <= 0) return '';
  if (hours === 24) return 'مرة واحدة في اليوم';
  if (hours === 48) return 'مرة كل يومين';
  if (hours % 24 === 0) return `مرة كل ${hours / 24} أيام`;
  return `مرة كل ${hours} ساعة`;
}

/** تنسيق وقت إتاحة المطالبة الجاية بتوقيت القاهرة. */
export function formatNextClaimArabic(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      timeZone: 'Africa/Cairo',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
