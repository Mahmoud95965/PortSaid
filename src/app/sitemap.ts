import type { MetadataRoute } from 'next';
import { getSupabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const SITE_URL = 'https://www.port-said-hub.site';

const ROUTES: { path: string; changeFrequency: 'weekly' | 'monthly' | 'daily'; priority: number }[] = [
  { path: '/', changeFrequency: 'weekly', priority: 1 },
  { path: '/places', changeFrequency: 'daily', priority: 0.9 },
  { path: '/explore', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/food', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/transport', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/housing', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/hotels', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/cafe', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/map', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/shop', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/clothes', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/fun', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/sport', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/sweets', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/memories', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/privacy', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/terms', changeFrequency: 'monthly', priority: 0.5 },
];

/**
 * Sitemap ديناميكي — بيتولد عند كل طلب (مش لقطة من وقت الـ build):
 * الصفحات الثابتة + صفحة الأماكن + صفحة لكل مكان نشط في الداتابيز
 * (/places/[id])، عشان جوجل يلاقي كل الأماكن ويفهرسها.
 * لو الداتابيز مش متاحة بيرجع الصفحات الثابتة بس (من غير ما يفشل).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = ROUTES.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const supabase = getSupabaseServer();
    if (supabase) {
      const { data } = await supabase
        .from('places')
        .select('id')
        .eq('status', 'active')
        .is('deleted_at', null)
        .limit(1000);
      for (const row of data || []) {
        entries.push({
          url: `${SITE_URL}/places/${row.id}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
    }
  } catch {
    // الداتابيز مش متاحة — الصفحات الثابتة كفاية، والـ sitemap ميفشلش.
  }

  return entries;
}
