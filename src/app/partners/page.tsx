'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { Store, Percent, Clock, QrCode, LogOut, Users, ListOrdered } from 'lucide-react';
import { offerScanUrl } from '@/lib/offers';
import { formatCooldownArabic } from '@/lib/offers';

interface OfferStats {
  total: number;
  byTier: { tier_index: number; count: number }[];
  recent: {
    customer_name: string;
    email: string;
    visit_number: number;
    tier_index: number;
    discount_applied: number;
    free_hour: boolean;
    claimed_at: string;
  }[];
}

interface PartnerOffer {
  id: string;
  merchant_name: string;
  title_ar: string;
  description_ar: string | null;
  discount_percent: number;
  tiers: { label: string; discount: number; free_hour: boolean; requires_photo: boolean }[];
  place_id: string | null;
  is_active: boolean;
  claim_cooldown_hours: number;
  stats: OfferStats;
}

/**
 * لوحة تحكم التاجر — بوابة partners.
 * التاجر بيشوف عروضه هو بس (اللي المسؤول ربطها بحسابه) ومطالباتها:
 * عدد المطالبات الكلي، العدد لكل شريحة، والعملاء اللي حصلوا على
 * العرض (الاسم + الإيميل — Mahmoud وافق إن التاجر يشوف الإيميل
 * عادي، 29 Nov 2026).
 * الـ QR لكل عرض هو هو اللي في صفحة المسؤول (نفس الرابط الثابت)،
 * وظاهر من فوق في بطاقة العرض وقابل للتنزيل.
 *
 * التخطيط: شريط ملخص فوق، وبعدين كل عرض في بطاقة مقسّمة لأقسام
 * واضحة ومفصولة: (1) كود QR ظاهر من فوق + تنزيل (2) معلومات العرض
 * (3) شرائح العرض (4) العملاء اللي حصلوا على العرض — كل قسم ليه
 * عنوان وحد فاصل، بدل ما كل البيانات تبقى متلاصقة.
 */
export default function PartnersDashboardPage() {
  const router = useRouter();
  const [merchant, setMerchant] = useState<{ name: string; email: string } | null>(null);
  const [offers, setOffers] = useState<PartnerOffer[]>([]);
  const [loading, setLoading] = useState(true);
  // صور QR لكل عرض — بتتولد أول ما العروض تتحمل، عشان الكود يبقى
  // ظاهر من فوق في البطاقة من غير ما التاجر يدوس على أي زر.
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/partners/me')
      .then((res) => res.json())
      .then((data) => {
        if (data?.ok) {
          setMerchant(data.merchant);
          setOffers(data.offers || []);
        } else {
          router.replace('/partners/login');
        }
      })
      .catch(() => router.replace('/partners/login'))
      .finally(() => setLoading(false));
  }, [router]);

  // توليد صور QR لكل العروض أول ما تتحمل.
  useEffect(() => {
    if (offers.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        offers.map(async (o) => {
          const url = offerScanUrl(o.id);
          const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: 'M' });
          return [o.id, dataUrl] as const;
        })
      );
      if (!cancelled) setQrUrls(Object.fromEntries(entries));
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [offers]);

  const handleLogout = async () => {
    try {
      await fetch('/api/partners/logout', { method: 'POST' });
    } catch {}
    router.replace('/partners/login');
  };

  const totalClaims = offers.reduce((sum, o) => sum + (o.stats?.total || 0), 0);
  const activeOffers = offers.filter((o) => o.is_active).length;

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] dark:bg-[#0a141f] text-ocean-900 dark:text-white">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
        {/* الهيدر: هوية التاجر + خروج */}
        <header className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="shrink-0 w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 grid place-items-center">
              <Store className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </span>
            <div className="min-w-0">
              <h1 className="font-black text-lg leading-tight truncate">
                {loading ? 'جارٍ التحميل…' : merchant?.name || 'بوابة التجار'}
              </h1>
              <p className="text-xs text-ocean-700/70 dark:text-white/60 font-medium truncate">
                {merchant?.email || 'Port Said Hub — partners'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-3 py-2 text-xs font-black hover:border-red-400 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </header>

        {loading ? (
          <p className="text-center text-sm font-bold text-ocean-700/70 dark:text-white/60 py-8">جارٍ تحميل عروضك…</p>
        ) : offers.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] p-8 text-center space-y-2">
            <Store className="w-8 h-8 text-ocean-700/40 dark:text-white/30 mx-auto" />
            <p className="font-black">لسه مفيش عروض مربوطة بحسابك</p>
            <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 font-medium">
              المسؤول هو اللي بيربط العروض بحسابك — كلّم إدارة Port Said Hub.
            </p>
          </div>
        ) : (
          <>
            {/* شريط الملخص: أرقامك في لمحة */}
            <section className="grid grid-cols-3 gap-3" aria-label="ملخص">
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm px-3 py-4 text-center space-y-1">
                <Store className="w-5 h-5 text-amber-600 dark:text-amber-400 mx-auto" />
                <p className="font-black text-xl leading-none">{offers.length}</p>
                <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50">عروضك</p>
              </div>
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm px-3 py-4 text-center space-y-1">
                <Percent className="w-5 h-5 text-teal2-600 dark:text-teal2-400 mx-auto" />
                <p className="font-black text-xl leading-none">{activeOffers}</p>
                <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50">عروض نشطة</p>
              </div>
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm px-3 py-4 text-center space-y-1">
                <Users className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto" />
                <p className="font-black text-xl leading-none">{totalClaims}</p>
                <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50">إجمالي المطالبات</p>
              </div>
            </section>

            {/* العروض */}
            <section className="space-y-6" aria-label="العروض">
              <h2 className="font-black text-base sm:text-lg px-1">عروضك</h2>

              {offers.map((offer) => {
                const lastClaim = offer.stats.recent[0];
                return (
                  <article
                    key={offer.id}
                    className="rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm overflow-hidden"
                  >
                    {/* 1) كود QR — ظاهر من فوق + قابل للتنزيل */}
                    <div className="p-5 sm:p-6 pb-0">
                      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-4 flex items-center gap-4">
                        {qrUrls[offer.id] ? (
                          <img
                            src={qrUrls[offer.id]}
                            alt="كود QR الخاص بالعرض"
                            className="shrink-0 w-28 h-28 sm:w-32 sm:h-32 rounded-xl bg-white border border-sand-200 dark:border-[#1d2d3e]"
                          />
                        ) : (
                          <div className="shrink-0 w-28 h-28 sm:w-32 sm:h-32 rounded-xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] grid place-items-center">
                            <p className="text-[11px] font-bold text-ocean-700/50 dark:text-white/40 text-center px-2">
                              جارٍ تجهيز الكود…
                            </p>
                          </div>
                        )}
                        <div className="min-w-0 space-y-2">
                          <h4 className="flex items-center gap-1.5 font-black text-sm">
                            <QrCode className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            كود QR الخاص بالعرض
                          </h4>
                          <p className="text-[11px] sm:text-xs font-bold text-ocean-700/60 dark:text-white/50 leading-relaxed">
                            اطبعه وحطّه جوه المحل — العميل بيمسحه من زر "الحصول علي العرض" والزيارة بتتسجل. الكود ده هو هو اللي في صفحة المسؤول.
                          </p>
                          {qrUrls[offer.id] && (
                            <a
                              href={qrUrls[offer.id]}
                              download={`qr-${offer.id.slice(0, 8)}.png`}
                              className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white font-black text-xs px-4 py-2.5 shadow-sm transition active:scale-[0.98]"
                            >
                              <QrCode className="w-4 h-4" />
                              <span>تنزيل كود QR</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 2) معلومات العرض */}
                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-black text-base sm:text-lg leading-tight">{offer.merchant_name}</h3>
                            <span
                              className={`shrink-0 w-2.5 h-2.5 rounded-full ${offer.is_active ? 'bg-emerald-500' : 'bg-slate-400'}`}
                              title={offer.is_active ? 'نشط' : 'متوقف'}
                            />
                          </div>
                          <p className="text-xs sm:text-sm text-ocean-700/80 dark:text-white/60 font-medium mt-1">
                            {offer.title_ar}
                          </p>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-3 py-1.5 text-xs font-black">
                          <Percent className="w-3.5 h-3.5" />
                          <span>حتى {offer.discount_percent}%</span>
                        </span>
                      </div>

                      {offer.description_ar && (
                        <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 leading-relaxed">
                          {offer.description_ar}
                        </p>
                      )}

                      {offer.claim_cooldown_hours > 0 && (
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-sand-50 dark:bg-[#152335] border border-sand-200 dark:border-[#1d2d3e] px-3 py-1.5 text-[11px] font-black text-ocean-700 dark:text-white/80">
                          <Clock className="w-3.5 h-3.5" />
                          <span>العميل يقدر يحصل على العرض {formatCooldownArabic(offer.claim_cooldown_hours)}</span>
                        </p>
                      )}

                      {/* أرقام العرض ده */}
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] px-3 py-2.5 text-center">
                          <p className="font-black text-base leading-none">{offer.stats.total}</p>
                          <p className="text-[10px] font-bold text-ocean-700/60 dark:text-white/50 mt-1">مطالبات</p>
                        </div>
                        <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] px-3 py-2.5 text-center">
                          <p className="font-black text-base leading-none">{offer.tiers.length}</p>
                          <p className="text-[10px] font-bold text-ocean-700/60 dark:text-white/50 mt-1">شرائح</p>
                        </div>
                        <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] px-3 py-2.5 text-center">
                          <p className="font-black text-base leading-none">
                            {lastClaim?.claimed_at
                              ? new Date(lastClaim.claimed_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
                              : '—'}
                          </p>
                          <p className="text-[10px] font-bold text-ocean-700/60 dark:text-white/50 mt-1">آخر مطالبة</p>
                        </div>
                      </div>
                    </div>

                    {/* 3) شرائح العرض */}
                    {offer.tiers.length > 0 && (
                      <div className="px-5 sm:px-6 pb-5 sm:pb-6">
                        <div className="border-t border-sand-200 dark:border-[#1d2d3e] pt-4">
                          <h4 className="flex items-center gap-1.5 font-black text-sm mb-2">
                            <ListOrdered className="w-4 h-4 text-ocean-700/60 dark:text-white/50" />
                            شرائح العرض
                          </h4>
                          <ul className="divide-y divide-sand-100 dark:divide-[#1d2d3e]">
                            {offer.tiers.map((tier, i) => {
                              const count = offer.stats.byTier.find((b) => b.tier_index === i)?.count || 0;
                              return (
                                <li key={i} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0">
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-bold leading-snug">{tier.label}</p>
                                    <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50 mt-0.5">
                                      خصم {tier.discount}%{tier.free_hour ? ' + ساعة مجانية' : ''}
                                    </p>
                                  </div>
                                  <span className="shrink-0 rounded-full bg-teal2-50 dark:bg-teal2-950/40 text-teal2-700 dark:text-teal2-300 px-2.5 py-1 text-[11px] font-black whitespace-nowrap">
                                    {count} {count === 1 ? 'مطالبة' : 'مطالبات'}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* 4) العملاء اللي حصلوا على العرض */}
                    <div className="px-5 sm:px-6 pb-5 sm:pb-6">
                      <div className="border-t border-sand-200 dark:border-[#1d2d3e] pt-4">
                        <h4 className="flex items-center gap-1.5 font-black text-sm mb-2">
                          <Users className="w-4 h-4 text-ocean-700/60 dark:text-white/50" />
                          العملاء اللي حصلوا على العرض
                        </h4>
                        {offer.stats.recent.length === 0 ? (
                          <p className="text-xs font-bold text-ocean-700/50 dark:text-white/40 py-2">
                            لسه محدش طالب بالعرض ده.
                          </p>
                        ) : (
                          <ul className="divide-y divide-sand-100 dark:divide-[#1d2d3e]">
                            {offer.stats.recent.map((c, i) => (
                              <li key={i} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-black truncate">{c.customer_name || '—'}</p>
                                  {c.email && (
                                    <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50 truncate mt-0.5" dir="ltr" style={{ textAlign: 'right' }}>
                                      {c.email}
                                    </p>
                                  )}
                                  <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50 mt-0.5">
                                    زيارة رقم {c.visit_number} • خصم {c.discount_applied}%{c.free_hour ? ' + ساعة' : ''}
                                  </p>
                                </div>
                                <span className="shrink-0 text-[11px] font-bold text-ocean-700/50 dark:text-white/40 whitespace-nowrap">
                                  {c.claimed_at
                                    ? new Date(c.claimed_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
                                    : ''}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}

        <p className="text-center text-[11px] text-ocean-700/50 dark:text-white/40 font-medium">
          بتشوف اسم العميل وإيميله بس، من غير أي بيانات تانية عنه.
        </p>
      </div>
    </div>
  );
}
