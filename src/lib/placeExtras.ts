// بيانات إضافية عن الأماكن — صور الواجهة والمنيو.
// كانت في PlaceDetail.tsx، واتنقلت هنا عشان صفحات الأماكن العامة
// (/places — للزوار وجوجل) تستخدم نفس البيانات من غير ما تستورد
// مكونات الواجهة التفاعلية.

export const PLACE_HERO_PHOTOS: Record<string, string> = {
  // مطعم وكافيه كاستن
  '20000000-0000-0000-0000-000000000001': '/assets/port-said/hero-02.webp',
  // مجمع الجراج
  '20000000-0000-0000-0000-000000000002': '/assets/port-said/gallery/balconies-street.webp',
  // كافيه ومطعم الشاطئ
  '20000000-0000-0000-0000-000000000004': '/assets/port-said/port-said-port-night.webp',
  // مطعم ابن حميدو
  '20000000-0000-0000-0000-000000000005': '/assets/port-said/hero-02.webp',
  // ديليسبس الممشى السياحي
  '20000000-0000-0000-0000-000000000009': '/assets/port-said/hero-01.webp',
  // سوق الأسماك الحضاري
  '20000000-0000-0000-0000-000000000031': '/assets/port-said/gallery/ship.webp',
  // مطعم الجندي
  '20000000-0000-0000-0000-000000000075': '/assets/port-said/hero-03.webp',
  // سوق السمك الحضاري الجديد
  '20000000-0000-0000-0000-000000000084': '/assets/port-said/gallery/ship.webp',
  // قاعدة تمثال ديليسبس
  '20000000-0000-0000-0000-000000000100': '/assets/port-said/hero-01.webp',
  // De Lesseps Bay
  '20000000-0000-0000-0000-000000000128': '/assets/port-said/port-said-port-night.webp',
  // Cap d'Or
  '20000000-0000-0000-0000-000000000138': '/assets/port-said/gallery/balconies-street.webp',
  // مطعم الجندي للأسماك بورفؤاد
  '20000000-0000-0000-0000-000000000191': '/assets/port-said/hero-03.webp',
  // الممشى السياحي
  '20000000-0000-0000-0000-000000000253': '/assets/port-said/hero-01.webp',
  // متحف النصر للفن الحديث
  '20000000-0000-0000-0000-000000000256': '/assets/port-said/gallery/martyrs-square.webp',
  // بلايستيشن +90 (التعاونيات، حي الزهور) — صورة واجهة المحل الحقيقية
  // اللي بعتها محمود 29 Nov 2026 (مقصوصة 16:10 على يافطة +90).
  // الصورة مستضافة في Supabase Storage (site-images) لأن أداة النشر
  // بتقبل ملفات نصية بس — مش ملف في الريبو.
  '30000000-0000-0000-0000-000000000199': 'https://txnmrfhctdbmgpipqiay.supabase.co/storage/v1/object/public/site-images/plus90-storefront.jpg',
};

export function getPlaceHeroPhoto(place: { id: string; n?: string; ds?: string }): string {
  if (PLACE_HERO_PHOTOS[place.id]) {
    return PLACE_HERO_PHOTOS[place.id];
  }
  const name = (place.n || '').toLowerCase();
  const desc = (place.ds || '').toLowerCase();

  if (name.includes('فنار')) return '/assets/port-said/port-said-lighthouse.webp';
  if (name.includes('ديليسبس') || name.includes('ممشى')) return '/assets/port-said/hero-01.webp';
  if (name.includes('سلام') || name.includes('مسجد')) return '/assets/port-said/port-said-mosque.webp';
  if (name.includes('كاستن') || name.includes('سمك') || desc.includes('سمك')) return '/assets/port-said/hero-02.webp';
  if (name.includes('جندي')) return '/assets/port-said/hero-03.webp';
  if (name.includes('بينوس') || name.includes('كافيه') || desc.includes('كافيه')) return '/assets/port-said/port-said-port-night.webp';
  if (name.includes('شهداء') || name.includes('مسلة') || name.includes('نصر')) return '/assets/port-said/gallery/martyrs-square.webp';
  if (name.includes('سيلفر') || name.includes('كاساتا') || name.includes('حلويات')) return '/assets/port-said/gallery/balconies-street.webp';
  if (name.includes('سفينة') || name.includes('قناة')) return '/assets/port-said/gallery/ship.webp';
  return '/assets/port-said/hero-01.webp';
}

// منيو المحلات — بيانات حقيقية من صور المنيو اللي بتوصل من المحل نفسه.
// بلايستيشن +90: المنيو اللي بعته م/كريم عاطف (الصورة وصلت 29 Nov 2026
// عبر محمود). الأسعار بالجنيه من البوستر نفسه، واتقرأت من الصورة سطر
// سطر واتأكدت. ملحوظة: قسم العصائر في البوستر فيه سعر يتيم (30) من
// غير اسم صنف جنبه — متسجّلش في القايمة عشان مفيش صنف مؤكد يتربط بيه.
// صورة البوستر الأصلية مستضافة في Supabase Storage (site-images) لنفس
// سبب صورة الواجهة (أداة النشر بتقبل ملفات نصية بس).
export interface MenuItem {
  name: string;
  price: number;
}
export interface MenuSection {
  title: string;
  items: MenuItem[];
}
export interface PlaceMenu {
  image: string;
  sections: MenuSection[];
}
export const PLACE_MENUS: Record<string, PlaceMenu> = {
  '30000000-0000-0000-0000-000000000199': {
    image:
      'https://txnmrfhctdbmgpipqiay.supabase.co/storage/v1/object/public/site-images/plus90-menu.jpg',
    sections: [
      {
        title: 'مشروبات باردة',
        items: [
          { name: 'مياه معدنية صغيرة', price: 10 },
          { name: 'مياه معدنية كبيرة', price: 15 },
          { name: 'بيبسي', price: 20 },
          { name: 'كوكاكولا', price: 20 },
          { name: 'سبرايت', price: 20 },
          { name: 'ميرندا', price: 20 },
          { name: 'سفن أب', price: 20 },
          { name: 'ريد بول', price: 75 },
          { name: 'ستنج صغيرة', price: 15 },
          { name: 'ستنج كبيرة', price: 20 },
          { name: 'قولت كبيرة', price: 25 },
          { name: 'فيوري', price: 25 },
          { name: 'توست', price: 20 },
          { name: 'موهيتو', price: 50 },
        ],
      },
      {
        title: 'مشروبات ساخنة',
        items: [
          { name: 'شاي', price: 15 },
          { name: 'شاي لنعناع', price: 20 },
          { name: 'قهوة سادة', price: 20 },
          { name: 'قهوة تركي', price: 25 },
          { name: 'قهوة فرنسي', price: 35 },
          { name: 'كابتشينو', price: 30 },
          { name: 'نسكافيه', price: 30 },
          { name: 'هوت شوكليت', price: 40 },
          { name: 'سحلب', price: 50 },
        ],
      },
      {
        title: 'عصائر طبيعية 100% فريش',
        items: [
          { name: 'عصير مانجو', price: 45 },
          { name: 'عصير برتقال', price: 40 },
          { name: 'عصير فراولة', price: 45 },
          { name: 'عصير جوافة', price: 40 },
        ],
      },
      {
        title: 'سناكس',
        items: [
          { name: 'شيبسي كبير', price: 15 },
          { name: 'اندومي صغير', price: 15 },
          { name: 'اندومي كبير', price: 20 },
        ],
      },
    ],
  },
};
