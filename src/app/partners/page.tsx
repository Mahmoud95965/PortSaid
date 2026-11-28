'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { Store, Percent, Clock, Camera, QrCode, LogOut, X } from 'lucide-react';
import { offerScanUrl } from '@/lib/offers';
import { formatCooldownArabic } from '@/lib/offers';

interface OfferStats {
  total: number;
  byTier: { tier_index: number; count: number }[];
  recent: {
    customer_name: string;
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
 * عدد المطالبات الكلي، العدد لكل شريحة، وأسماء العملاء اللي طالبوا
 * (الاسم بس — من غير أي بيانات تانية عن العميل).
 * الـ QR لكل عرض هو هو اللي في صفحة المسؤول (نفس الرابط الثابت).
 */
export default function PartnersDashboardPage() {
  const router = useRouter();
  const [merchant, setMerchant] = useState<{ name: string; email: string } | null>(null);
  const [offers, setOffers] = useState<PartnerOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrOffer, setQrOffer] = useState<{ id: string; merchant_name: string; url: string; dataUrl: string } | null>(null);
  const [loadingQrId, setLoadingQrId] = useState<string | null>(null);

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

  const handleLogout = async () => {
    try {
      await fetch('/api/partners/logout', { method: 'POST' });
    } catch {}
    router.replace('/partners/login');
  };

  const handleShowQr = async (offer: PartnerOffer) => {
    try {
      setLoadingQrId(offer.id);
      const url = offerScanUrl(offer.id);
      const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: 'M' });
      setQrOffer({ id: offer.id, merchant_name: offer.merchant_name || '', url, dataUrl });
    } catch {
      // ignore
    } finally {
      setLoadingQrId(null);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] dark:bg-[#0a141f] text-ocean-900 dark:text-white">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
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
          offers.map((offer) => (
            <article
              key={offer.id}
              className="rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm overflow-hidden"
            >
              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-black text-base sm:text-lg leading-tight">{offer.merchant_name}</h2>
                    <p className="text-xs sm:text-sm text-ocean-700/80 dark:text-white/60 font-medium mt-0.5">
                      {offer.title_ar}
                    </p>
                    {offer.description_ar && (
                      <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 leading-relaxed mt-1.5">
                        {offer.description_ar}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-black">
                    <Percent className="w-3.5 h-3.5" />
                    <span>حتى {offer.discount_percent}%</span>
                  </span>
                </div>

                {offer.claim_cooldown_hours > 0 && (
                  <p className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2.5 py-1 text-[11px] font-black text-ocean-700 dark:text-white/80">
                    <Clock className="w-3 h-3" />
                    <span>العميل يقدر يحصل على العرض {formatCooldownArabic(offer.claim_cooldown_hours)}</span>
                  </p>
                )}

                <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] px-3 py-2.5 space-y-2">
                  <p className="text-xs sm:text-sm font-black">
                    إجمالي المطالبات: {offer.stats.total}
                  </p>
                  {offer.tiers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {offer.tiers.map((tier, i) => {
                        const count = offer.stats.byTier.find((b) => b.tier_index === i)?.count || 0;
                        return (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[11px] font-black"
                          >
                            <span>شريحة {i + 1}: خصم {tier.discount}%{tier.free_hour ? ' + ساعة' : ''}</span>
                            <span className="text-teal2-700 dark:text-teal2-300">× {count}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {offer.stats.recent.length > 0 && (
                    <div>
                      <p className="text-[11px] font-black text-ocean-700/60 dark:text-white/50 mb-1">أحدث العملاء اللي طالبوا بالعرض (الاسم بس):</p>
                      <ul className="space-y-1">
                        {offer.stats.recent.map((c, i) => (
                          <li key={i} className="flex flex-wrap items-center gap-x-2 text-xs font-bold">
                            <span>{c.customer_name || '—'}</span>
                            <span className="text-ocean-700/60 dark:text-white/50">زيارة رقم {c.visit_number}</span>
                            <span className="text-teal2-700 dark:text-teal2-300">
                              خصم {c.discount_applied}%{c.free_hour ? ' + ساعة' : ''}
                            </span>
                            <span className="text-ocean-700/50 dark:text-white/40">
                              {c.claimed_at ? c.claimed_at.slice(0, 10) : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={loadingQrId === offer.id}
                  onClick={() => handleShowQr(offer)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 text-[#3d2a06] text-xs sm:text-sm font-black px-4 py-2.5 shadow-md hover:brightness-110 transition active:scale-[0.98] disabled:opacity-50"
                >
                  <QrCode className="w-4 h-4" />
                  <span>عرض كود QR</span>
                </button>
              </div>
            </article>
          ))
        )}

        <p className="text-center text-[11px] text-ocean-700/50 dark:text-white/40 font-medium">
          خصوصية العميل محفوظة — بتشوف اسم العميل بس، من غير أي بيانات تانية عنه.
        </p>
      </div>

      {qrOffer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setQrOffer(null)}>
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#0c1622] shadow-2xl p-6 text-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-black text-base">كود QR — {qrOffer.merchant_name}</h4>
            <img src={qrOffer.dataUrl} alt="QR code" className="w-56 h-56 mx-auto rounded-2xl border border-sand-200 dark:border-[#1d2d3e]" />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 break-all font-mono" dir="ltr">
              {qrOffer.url}
            </p>
            <p className="text-xs font-bold text-ocean-700 dark:text-white/80">
              اطبع الكود ده وحطّه جوه المحل — العميل بيمسحه من زر "الحصول علي العرض" والزيارة بتتسجل. الكود ده هو هو اللي في صفحة المسؤول.
            </p>
            <button
              type="button"
              onClick={() => setQrOffer(null)}
              className="px-5 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-sm"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
