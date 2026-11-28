'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, Percent, Clock, Camera, Store, ArrowLeft, QrCode, ChevronLeft } from 'lucide-react';
import { OfferScannerModal } from '@/components/OfferScannerModal';
import { formatCooldownArabic, formatNextClaimArabic } from '@/lib/offers';

interface OfferTier {
  label: string;
  discount: number;
  free_hour: boolean;
  requires_photo: boolean;
}

interface Offer {
  id: string;
  merchant_name: string;
  title_ar: string;
  description_ar: string | null;
  discount_percent: number;
  tiers: OfferTier[];
  place_id: string | null;
  claim_cooldown_hours: number;
  created_at: string | null;
}

interface OffersViewProps {
  onBack: () => void;
  onSelectPlace?: (id: string) => void;
  /** من صفحة محل: افتح تفاصيل عرض معيّن على طول لما العروض تتحمل. */
  initialOfferId?: string | null;
  onInitialOfferConsumed?: () => void;
}

function TierList({ tiers }: { tiers: OfferTier[] }) {
  if (tiers.length === 0) return null;
  return (
    <ol className="space-y-2">
      {tiers.map((tier, i) => (
        <li
          key={i}
          className="flex items-start gap-2.5 rounded-2xl bg-sand-50 dark:bg-[#152335] px-3 py-2.5"
        >
          <span className="shrink-0 w-6 h-6 rounded-full bg-teal2-600 text-white grid place-items-center text-[11px] font-black mt-0.5">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-bold text-ocean-900 dark:text-white leading-relaxed">
              {tier.label}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[11px] font-black text-teal2-700 dark:text-teal2-300">
                خصم {tier.discount}%
              </span>
              {tier.free_hour && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[11px] font-black text-amber-700 dark:text-amber-300">
                  <Clock className="w-3 h-3" />
                  <span>ساعة مجاني</span>
                </span>
              )}
              {tier.requires_photo && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[11px] font-black text-ocean-700 dark:text-white/80">
                  <Camera className="w-3 h-3" />
                  <span>صورة وكومنت</span>
                </span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * صفحة "العروض والخصومات" — بتعرض العروض والخصومات الحقيقية بس:
 * المحلات اللي عندها عرض متفق عليه فعلاً (جدول offers)، مش كل الأماكن.
 * كل الأماكن المستوردة واخدة خصم 10% افتراضي، فالصفحة دي مش بتقرا
 * من حقل الخصم بتاع الأماكن — بتقرا العروض النشطة من GET /api/offers.
 *
 * القايمة مختصرة (اسم المحل + عنوان العرض + خصم حتى X%)، والضغطة
 * على عرض بتفتح صفحته لوحده بكل التفاصيل والشرائح وزر
 * "الحصول علي العرض" اللي بيفتح الكاميرا لمسح QR المحل.
 */
export const OffersView: React.FC<OffersViewProps> = ({ onBack, onSelectPlace, initialOfferId, onInitialOfferConsumed }) => {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [scanningOffer, setScanningOffer] = useState<Offer | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/offers')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data?.offers)) setOffers(data.offers);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // فتح عرض معيّن جاي من صفحة محل — مرة واحدة لما العروض تتحمل.
  useEffect(() => {
    if (!initialOfferId || loading) return;
    const target = offers.find((o) => o.id === initialOfferId);
    if (target) setSelectedOffer(target);
    onInitialOfferConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOfferId, loading]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => (selectedOffer ? setSelectedOffer(null) : onBack())}
          type="button"
          className="group w-10 h-10 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] grid place-items-center shrink-0 hover:border-teal2-500 transition active:scale-95"
          aria-label="رجوع"
        >
          <ArrowRight className="w-4 h-4 text-ocean-900 dark:text-white transition-transform group-hover:translate-x-1" />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Percent className="w-5 h-5 sm:w-6 sm:h-6 text-amber-500 shrink-0" />
            <span>{selectedOffer ? selectedOffer.merchant_name : 'العروض والخصومات'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-ocean-700/80 dark:text-white/60 font-medium mt-0.5">
            {selectedOffer
              ? selectedOffer.title_ar
              : 'عروض حقيقية من محلات بورسعيد — بس اللي عندها عرض متفق عليه'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] p-6 text-center">
          <p className="text-sm font-bold text-ocean-700/80 dark:text-white/60">جارٍ تحميل العروض...</p>
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] p-6 sm:p-8 text-center space-y-2">
          <Store className="w-8 h-8 text-ocean-700/40 dark:text-white/30 mx-auto" />
          <p className="font-black text-ocean-900 dark:text-white">لا توجد عروض حالياً</p>
          <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 font-medium">
            العروض الجديدة بتنزل هنا أول بأول — تابعنا.
          </p>
        </div>
      ) : selectedOffer ? (
        /* ===== صفحة العرض لوحده: كل التفاصيل ===== */
        <article className="rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-black text-base sm:text-lg text-ocean-900 dark:text-white leading-tight">
                  {selectedOffer.merchant_name}
                </h2>
                <p className="text-xs sm:text-sm text-ocean-700/80 dark:text-white/60 font-medium mt-0.5">
                  {selectedOffer.title_ar}
                </p>
                {selectedOffer.description_ar && (
                  <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 leading-relaxed mt-1.5">
                    {selectedOffer.description_ar}
                  </p>
                )}
                {selectedOffer.claim_cooldown_hours > 0 && (
                  <p className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2.5 py-1 text-[11px] font-black text-ocean-700 dark:text-white/80 mt-2">
                    <Clock className="w-3 h-3" />
                    <span>تقدر تحصل على العرض {formatCooldownArabic(selectedOffer.claim_cooldown_hours)}</span>
                  </p>
                )}
              </div>
              {selectedOffer.discount_percent > 0 && (
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-black">
                  <Percent className="w-3.5 h-3.5" />
                  <span>حتى {selectedOffer.discount_percent}%</span>
                </span>
              )}
            </div>

            <TierList tiers={selectedOffer.tiers} />

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setScanningOffer(selectedOffer)}
                type="button"
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 text-[#3d2a06] text-xs sm:text-sm font-black px-4 py-2.5 shadow-md shadow-amber-950/20 hover:brightness-110 transition active:scale-[0.98]"
              >
                <QrCode className="w-4 h-4" />
                <span>الحصول علي العرض</span>
              </button>
              {selectedOffer.place_id && onSelectPlace && (
                <button
                  onClick={() => onSelectPlace(selectedOffer.place_id as string)}
                  type="button"
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white text-xs sm:text-sm font-black px-4 py-2.5 transition active:scale-[0.98]"
                >
                  <span>شوف صفحة المحل</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </article>
      ) : (
        /* ===== القايمة: بطاقة مختصرة لكل عرض ===== */
        <div className="space-y-3 sm:space-y-4">
          {offers.map((offer) => (
            <button
              key={offer.id}
              onClick={() => setSelectedOffer(offer)}
              type="button"
              className="w-full text-right rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm overflow-hidden hover:border-amber-400 dark:hover:border-amber-600 transition active:scale-[0.99]"
            >
              <div className="p-4 sm:p-5 flex items-center gap-3">
                <span className="shrink-0 w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 grid place-items-center">
                  <Percent className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-black text-base text-ocean-900 dark:text-white leading-tight truncate">
                    {offer.merchant_name}
                  </span>
                  <span className="block text-xs sm:text-sm text-ocean-700/80 dark:text-white/60 font-medium mt-0.5 truncate">
                    {offer.title_ar}
                  </span>
                  {offer.description_ar && (
                    <span className="block text-[11px] sm:text-xs text-ocean-700/60 dark:text-white/50 mt-1 line-clamp-1">
                      {offer.description_ar}
                    </span>
                  )}
                </span>
                <span className="shrink-0 flex flex-col items-end gap-1">
                  {offer.discount_percent > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-[11px] font-black">
                      <span>حتى {offer.discount_percent}%</span>
                    </span>
                  )}
                  {offer.claim_cooldown_hours > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[10px] font-black text-ocean-700 dark:text-white/70">
                      <Clock className="w-3 h-3" />
                      <span>{formatCooldownArabic(offer.claim_cooldown_hours)}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-teal2-700 dark:text-teal2-300">
                    <span>التفاصيل</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {scanningOffer && (
        <OfferScannerModal offer={scanningOffer} onClose={() => setScanningOffer(null)} />
      )}
    </div>
  );
};
