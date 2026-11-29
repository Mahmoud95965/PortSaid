import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getSupabaseServer } from '@/lib/supabase/server';
import { CATS } from '@/lib/constants';
import { PLACE_MENUS, getPlaceHeroPhoto } from '@/lib/placeExtras';

export const dynamic = 'force-dynamic';
// ⚠️ درس 29 Nov 2026: `force-dynamic` لوحده ما كانش كفاية — صفحة +90 فضلت
// تعرض إحداثيات ورابط اتجاهات قديمين بعد تحديث قاعدة البيانات، يعني الـ build
// كان بيحفظ نسخة static من الصفحة. `revalidate = 0` + قراءة الـ headers
// (Dynamic API) بيمنعوا الـ prerender تماماً — نفس إصلاح /api/offers.
export const revalidate = 0;

const SITE_URL = 'https://www.port-said-hub.site';

interface PlaceRow {
  id: string;
  name_ar: string;
  area_ar: string | null;
  description_ar: string | null;
  latitude: number;
  longitude: number;
  rating: number | null;
  ratings_count: number | null;
  maps_url: string | null;
  phone: string | null;
  catCode: string;
}

interface OfferRow {
  id: string;
  title_ar: string;
  discount_percent: number;
  tiers: { label: string; discount: number; free_hour: boolean; requires_photo: boolean }[];
}

interface ReviewRow {
  rating: number;
  comment: string | null;
  created_at: string;
  user_name: string;
}

async function loadPlace(id: string): Promise<{
  place: PlaceRow | null;
  offers: OfferRow[];
  reviews: ReviewRow[];
}> {
  const supabase = getSupabaseServer();
  if (!supabase) return { place: null, offers: [], reviews: [] };

  const { data: row } = await supabase
    .from('places')
    .select('id, name_ar, area_ar, description_ar, latitude, longitude, rating, ratings_count, maps_url, phone, categories(code)')
    .eq('id', id)
    .eq('status', 'active')
    .is('deleted_at', null)
    .maybeSingle();
  if (!row) return { place: null, offers: [], reviews: [] };

  const place: PlaceRow = {
    id: row.id,
    name_ar: row.name_ar,
    area_ar: row.area_ar ?? null,
    description_ar: row.description_ar ?? null,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    rating: row.rating != null ? Number(row.rating) : null,
    ratings_count: row.ratings_count ?? null,
    maps_url: row.maps_url ?? null,
    phone: row.phone ?? null,
    catCode: (row.categories as any)?.code || 'fun',
  };

  const { data: offerRows } = await supabase
    .from('offers')
    .select('id, title_ar, discount_percent, tiers')
    .eq('place_id', id)
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  const offers: OfferRow[] = (offerRows || []).map((o: any) => ({
    id: o.id,
    title_ar: o.title_ar,
    discount_percent: o.discount_percent,
    tiers: Array.isArray(o.tiers) ? o.tiers : [],
  }));

  const { data: reviewRows } = await supabase
    .from('place_reviews')
    .select('rating, comment, created_at, users(name)')
    .eq('place_id', id)
    .eq('status', 'visible')
    .order('created_at', { ascending: false })
    .limit(20);
  const reviews: ReviewRow[] = (reviewRows || []).map((r: any) => ({
    rating: r.rating,
    comment: r.comment ?? null,
    created_at: r.created_at,
    user_name: r.users?.name || 'زائر',
  }));

  return { place, offers, reviews };
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const { place } = await loadPlace(params.id);
  if (!place) return { title: 'المكان مش موجود | Port Said Hub' };
  const title = `${place.name_ar} | ${place.area_ar || 'بورسعيد'} | Port Said Hub`;
  const description = (place.description_ar || `${place.name_ar} في ${place.area_ar || 'بورسعيد'} — دليل Port Said Hub.`).slice(0, 160);
  const hero = getPlaceHeroPhoto({ id: place.id, n: place.name_ar, ds: place.description_ar || '' });
  const image = hero.startsWith('http') ? hero : `${SITE_URL}${hero}`;
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/places/${place.id}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/places/${place.id}`,
      siteName: 'Port Said Hub',
      images: [{ url: image }],
      type: 'article',
    },
  };
}

/**
 * صفحة مكان عامة — للزوار وجوجل، من غير تسجيل دخول.
 * بتترسم على السيرفر (محتوى حقيقي في الـ HTML): الاسم، الوصف،
 * العنوان، التليفون، التقييم، العروض، المنيو، وآراء الزوار.
 * التطبيق نفسه لسه بيتطلب تسجيل دخول للأفعال (كتابة تقييم،
 * المطالبة بالعرض).
 */
export default async function PublicPlacePage({ params }: { params: { id: string } }) {
  // قراءة الـ headers بتخلي الصفحة dynamic بالضرورة — من غيرها الـ build
  // بيحفظ نسخة static (شوف التعليق فوق).
  void headers();
  const { place, offers, reviews } = await loadPlace(params.id);
  if (!place) notFound();

  const catTitle = CATS[place.catCode]?.t || 'مكان';
  const hero = getPlaceHeroPhoto({ id: place.id, n: place.name_ar, ds: place.description_ar || '' });
  const menu = PLACE_MENUS[place.id];
  const maxDiscount = offers.length > 0 ? Math.max(...offers.map((o) => o.discount_percent)) : 0;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: place.name_ar,
    description: place.description_ar || undefined,
    address: place.area_ar || undefined,
    geo: { '@type': 'GeoCoordinates', latitude: place.latitude, longitude: place.longitude },
    ...(place.rating != null
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: place.rating,
            reviewCount: place.ratings_count || reviews.length || 1,
          },
        }
      : {}),
    ...(place.phone ? { telephone: place.phone } : {}),
    url: `${SITE_URL}/places/${place.id}`,
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] text-ocean-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
        <p className="text-xs font-bold">
          <Link href="/places" className="text-teal-700 hover:underline">
            ← كل الأماكن
          </Link>
          <span className="text-ocean-700/40"> | </span>
          <Link href="/" className="text-teal-700 hover:underline">
            افتح التطبيق
          </Link>
        </p>

        <article className="rounded-3xl bg-white border border-sand-200 shadow-sm overflow-hidden">
          <img
            src={hero.startsWith('http') ? hero : hero}
            alt={place.name_ar}
            className="w-full aspect-[16/10] object-cover"
          />
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-xs font-bold text-teal-700">{catTitle}</p>
              <h1 className="font-black text-2xl leading-tight mt-1">{place.name_ar}</h1>
              {place.area_ar && <p className="text-sm text-ocean-700/70 font-medium mt-1">{place.area_ar}</p>}
              {place.rating != null && (
                <p className="text-sm font-black text-amber-600 mt-2">
                  ★ {place.rating}
                  {place.ratings_count ? ` (${place.ratings_count.toLocaleString('ar-EG')} تقييم على جوجل)` : ''}
                </p>
              )}
            </div>

            {place.description_ar && (
              <p className="text-sm leading-relaxed text-ocean-900/80">{place.description_ar}</p>
            )}

            {(place.phone || place.maps_url) && (
              <div className="flex flex-wrap gap-2">
                {place.phone && (
                  <a
                    href={`tel:${place.phone.replace(/\s+/g, '')}`}
                    className="rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black px-4 py-2.5"
                    dir="ltr"
                  >
                    {place.phone}
                  </a>
                )}
                {place.maps_url && (
                  <a
                    href={place.maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-2xl bg-white border border-sand-200 text-sm font-black px-4 py-2.5 hover:border-teal-600"
                  >
                    شوفه على الخريطة
                  </a>
                )}
              </div>
            )}

            {offers.length > 0 && (
              <section className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-3">
                <p className="font-black text-sm text-amber-900">عليه عرض خصم حتى {maxDiscount}%</p>
                {offers.map((o) => (
                  <div key={o.id} className="space-y-1">
                    <p className="text-xs font-black text-amber-900">{o.title_ar}</p>
                    <ul className="space-y-1">
                      {o.tiers.map((t, i) => (
                        <li key={i} className="text-xs font-bold text-amber-800/80">
                          • {t.label} — خصم {t.discount}%{t.free_hour ? ' + ساعة مجانية' : ''}
                        </li>
                      ))}
                    </ul>
                    <p>
                      <Link
                        href={`/scan/${o.id}`}
                        className="inline-block rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-black px-4 py-2"
                      >
                        شوف العرض
                      </Link>
                    </p>
                  </div>
                ))}
              </section>
            )}

            {menu && (
              <section>
                <h2 className="font-black text-base mb-3">المنيو</h2>
                <div className="space-y-4">
                  {menu.sections.map((section) => (
                    <div key={section.title}>
                      <h3 className="font-black text-sm text-teal-700 mb-1.5">{section.title}</h3>
                      <ul className="divide-y divide-sand-100">
                        {section.items.map((item) => (
                          <li key={item.name} className="flex items-center justify-between gap-3 py-1.5">
                            <span className="text-xs sm:text-sm font-bold">{item.name}</span>
                            <span className="shrink-0 rounded-full bg-amber-100 text-amber-700 px-2.5 py-1 text-[11px] font-black whitespace-nowrap">
                              {item.price} ج.م
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <a href={menu.image} target="_blank" rel="noreferrer" className="block rounded-2xl overflow-hidden border border-sand-200">
                    <img src={menu.image} alt="صورة منيو المحل الأصلية" className="w-full h-auto" loading="lazy" />
                  </a>
                </div>
              </section>
            )}

            {reviews.length > 0 && (
              <section>
                <h2 className="font-black text-base mb-3">آراء الزوار ({reviews.length})</h2>
                <ul className="space-y-3">
                  {reviews.map((r, i) => (
                    <li key={i} className="rounded-2xl bg-sand-50 border border-sand-200 p-3.5 space-y-1">
                      <p className="text-xs font-black">
                        {r.user_name} <span className="text-amber-600">{'★'.repeat(r.rating)}</span>
                      </p>
                      {r.comment && <p className="text-xs sm:text-sm leading-relaxed">{r.comment}</p>}
                      <p className="text-[11px] text-ocean-700/50 font-bold">
                        {new Date(r.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-xs font-bold text-ocean-700/60 border-t border-sand-200 pt-3">
              عايز تقيّم المكان أو تحصل على العرض؟{' '}
              <Link href="/" className="text-teal-700 hover:underline">
                سجّل دخول في التطبيق
              </Link>
            </p>
          </div>
        </article>

        <footer className="text-center text-[11px] text-ocean-700/50 font-medium pb-4">
          Port Said Hub — دليلك في بورسعيد
        </footer>
      </div>
    </div>
  );
}
