import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { getSupabaseServer } from '@/lib/supabase/server';
import { CATS } from '@/lib/constants';

export const dynamic = 'force-dynamic';
// ⚠️ درس 29 Nov 2026: `force-dynamic` لوحده ما كانش كفاية — صفحات الأماكن
// فضلت تعرض بيانات قديمة بعد تحديث قاعدة البيانات، يعني الـ build كان بيحفظ
// نسخة static. `revalidate = 0` + قراءة الـ headers (Dynamic API) بيمنعوا
// الـ prerender تماماً — نفس إصلاح /api/offers وصفحة المكان.
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'كل الأماكن في بورسعيد | Port Said Hub',
  description:
    'تصفح كل الأماكن في بورسعيد: مطاعم وكافيهات ومعالم وترفيه وفنادق وتسوق — بالعناوين والتقييمات والأسعار.',
  alternates: { canonical: 'https://www.port-said-hub.site/places' },
};

interface PublicPlace {
  id: string;
  name_ar: string;
  area_ar: string | null;
  rating: number | null;
  ratings_count: number | null;
  catCode: string;
}

async function loadPlaces(): Promise<PublicPlace[]> {
  const supabase = getSupabaseServer();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('places')
    .select('id, name_ar, area_ar, rating, ratings_count, categories(code)')
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('name_ar', { ascending: true })
    .limit(1000);
  if (error || !data) return [];
  return data.map((row: any) => ({
    id: row.id,
    name_ar: row.name_ar,
    area_ar: row.area_ar ?? null,
    rating: row.rating != null ? Number(row.rating) : null,
    ratings_count: row.ratings_count ?? null,
    catCode: row.categories?.code || 'fun',
  }));
}

/**
 * صفحة الأماكن العامة — للزوار وجوجل، من غير تسجيل دخول.
 * بتترسم على السيرفر (محتوى حقيقي في الـ HTML) عشان محركات البحث
 * تقدر تفهرس الأماكن. التطبيق نفسه لسه بيتطلب تسجيل دخول للأفعال
 * (التقييمات، العروض، المطالبة بالخصم).
 */
export default async function PublicPlacesPage() {
  // قراءة الـ headers بتخلي الصفحة dynamic بالضرورة — من غيرها الـ build
  // بيحفظ نسخة static (شوف التعليق فوق).
  void headers();
  const places = await loadPlaces();
  const groups = new Map<string, PublicPlace[]>();
  for (const p of places) {
    const list = groups.get(p.catCode) || [];
    list.push(p);
    groups.set(p.catCode, list);
  }
  const order = Object.keys(CATS).filter((code) => groups.has(code));
  for (const code of Array.from(groups.keys())) {
    if (!order.includes(code)) order.push(code);
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] text-ocean-900">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-8">
        <header className="rounded-3xl bg-[#0b2a5b] text-white shadow-sm p-6 sm:p-8 space-y-2">
          <p className="text-xs font-bold text-amber-400">Port Said Hub — دليل بورسعيد</p>
          <h1 className="font-black text-2xl sm:text-3xl leading-tight">كل الأماكن في بورسعيد</h1>
          <p className="text-sm text-white/80 font-medium leading-relaxed">
            {places.length} مكان: مطاعم وكافيهات ومعالم وترفيه وفنادق وتسوق — بالعناوين
            والتقييمات. دوس على أي مكان عشان تشوف تفاصيله ومنيوه وعروضه.
          </p>
          <p className="pt-1">
            <Link href="/" className="inline-block rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-sm font-black px-5 py-2.5">
              افتح التطبيق
            </Link>
          </p>
        </header>

        {places.length === 0 ? (
          <p className="text-center text-sm font-bold text-ocean-700/70 py-8">
            الأماكن مش متاحة دلوقتي — جرّب تاني بعد شوية.
          </p>
        ) : (
          order.map((code) => {
            const cat = CATS[code];
            const list = groups.get(code) || [];
            return (
              <section key={code} aria-label={cat?.t || code}>
                <h2 className="font-black text-lg sm:text-xl px-1 mb-3">
                  {cat?.t || code} ({list.length})
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-3xl bg-white border border-sand-200 shadow-sm overflow-hidden"
                    >
                      <Link href={`/places/${p.id}`} className="block p-4 space-y-1.5 hover:bg-sand-50 transition">
                        <p className="font-black text-base leading-snug">{p.name_ar}</p>
                        {p.area_ar && (
                          <p className="text-xs text-ocean-700/70 font-medium">{p.area_ar}</p>
                        )}
                        {p.rating != null && (
                          <p className="text-xs font-black text-amber-600">
                            ★ {p.rating}
                            {p.ratings_count ? ` (${p.ratings_count.toLocaleString('ar-EG')} تقييم)` : ''}
                          </p>
                        )}
                        <p className="text-[11px] font-bold text-teal-700">شوف التفاصيل ←</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}

        <footer className="text-center text-[11px] text-ocean-700/50 font-medium pb-4">
          Port Said Hub — دليلك في بورسعيد
        </footer>
      </div>
    </div>
  );
}
