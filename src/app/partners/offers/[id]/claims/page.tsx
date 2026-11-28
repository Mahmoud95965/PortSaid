'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowRight, Users, Percent, Clock } from 'lucide-react';
import { formatCooldownArabic } from '@/lib/offers';

interface Claim {
  customer_name: string;
  email: string;
  visit_number: number;
  tier_index: number;
  discount_applied: number;
  free_hour: boolean;
  claimed_at: string;
}

interface OfferInfo {
  id: string;
  merchant_name: string;
  title_ar: string;
  discount_percent: number;
  tiers: { label: string; discount: number; free_hour: boolean; requires_photo: boolean }[];
  is_active: boolean;
  claim_cooldown_hours: number;
}

/**
 * صفحة مطالبات عرض واحد — للتاجر.
 * العملاء اللي حصلوا على العرض ده، في صفحة لوحدها (مش في الصفحة
 * الرئيسية): الاسم + الإيميل + رقم الزيارة + الشريحة + التاريخ.
 * التاجر بيشوف عروضه هو بس — السيرفر بيتأكد إن العرض مربوط
 * بحسابه قبل ما يرجّع أي مطالبة.
 */
export default function PartnerOfferClaimsPage() {
  const params = useParams();
  const router = useRouter();
  const offerId = typeof params?.id === 'string' ? params.id : '';
  const [offer, setOffer] = useState<OfferInfo | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [total, setTotal] = useState(0);
  const [byTier, setByTier] = useState<{ tier_index: number; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!offerId) {
      setLoading(false);
      setError('العرض مش موجود.');
      return;
    }
    fetch(`/api/partners/offers/${offerId}/claims`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.ok) {
          setOffer(data.offer);
          setClaims(data.claims || []);
          setTotal(data.total || 0);
          setByTier(data.byTier || []);
        } else if (data?.message === 'سجّل دخولك الأول.') {
          router.replace('/partners/login');
        } else {
          setError(data?.message || 'تعذر تحميل المطالبات.');
        }
      })
      .catch(() => setError('تعذر الاتصال — اتأكد من النت وجرّب تاني.'))
      .finally(() => setLoading(false));
  }, [offerId, router]);

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] dark:bg-[#0a141f] text-ocean-900 dark:text-white">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* الهيدر: رجوع + عنوان العرض */}
        <header className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm p-4 sm:p-5 space-y-3">
          <button
            type="button"
            onClick={() => router.push('/partners')}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-sand-50 dark:bg-[#152335] border border-sand-200 dark:border-[#1d2d3e] px-3 py-2 text-xs font-black hover:border-amber-400 transition"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع للوحة التحكم</span>
          </button>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-black text-lg leading-tight">
                {loading ? 'جارٍ التحميل…' : offer?.merchant_name || 'المطالبات'}
              </h1>
              <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 font-medium mt-1">
                {offer?.title_ar || 'العملاء اللي حصلوا على العرض'}
              </p>
              {offer && offer.claim_cooldown_hours > 0 && (
                <p className="inline-flex items-center gap-1.5 rounded-full bg-sand-50 dark:bg-[#152335] border border-sand-200 dark:border-[#1d2d3e] px-3 py-1.5 text-[11px] font-black text-ocean-700 dark:text-white/80 mt-2">
                  <Clock className="w-3.5 h-3.5" />
                  <span>العميل يقدر يحصل على العرض {formatCooldownArabic(offer.claim_cooldown_hours)}</span>
                </p>
              )}
            </div>
            {offer && (
              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-3 py-1.5 text-xs font-black">
                <Percent className="w-3.5 h-3.5" />
                <span>حتى {offer.discount_percent}%</span>
              </span>
            )}
          </div>
        </header>

        {loading ? (
          <p className="text-center text-sm font-bold text-ocean-700/70 dark:text-white/60 py-8">جارٍ تحميل المطالبات…</p>
        ) : error ? (
          <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] p-8 text-center space-y-2">
            <p className="font-black">{error}</p>
            <button
              type="button"
              onClick={() => router.push('/partners')}
              className="mt-2 px-5 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-sm"
            >
              رجوع للوحة التحكم
            </button>
          </div>
        ) : (
          <>
            {/* ملخص: إجمالي المطالبات + العدد لكل شريحة */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="ملخص المطالبات">
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm px-3 py-4 text-center space-y-1">
                <Users className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto" />
                <p className="font-black text-xl leading-none">{total}</p>
                <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50">إجمالي المطالبات</p>
              </div>
              {(offer?.tiers || []).map((tier, i) => {
                const count = byTier.find((b) => b.tier_index === i)?.count || 0;
                return (
                  <div
                    key={i}
                    className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-sm px-3 py-4 text-center space-y-1"
                  >
                    <p className="font-black text-xl leading-none">{count}</p>
                    <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50 leading-snug">
                      {tier.label}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* قايمة العملاء */}
            <section className="rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm overflow-hidden" aria-label="العملاء">
              <h2 className="flex items-center gap-1.5 font-black text-base px-5 sm:px-6 pt-5 pb-3">
                <Users className="w-4 h-4 text-ocean-700/60 dark:text-white/50" />
                العملاء اللي حصلوا على العرض
                <span className="text-[11px] font-bold text-ocean-700/50 dark:text-white/40">({claims.length})</span>
              </h2>
              {claims.length === 0 ? (
                <p className="text-xs font-bold text-ocean-700/50 dark:text-white/40 px-5 sm:px-6 pb-6">
                  لسه محدش طالب بالعرض ده.
                </p>
              ) : (
                <ul className="divide-y divide-sand-100 dark:divide-[#1d2d3e] px-5 sm:px-6 pb-2">
                  {claims.map((c, i) => {
                    const tier = offer?.tiers?.[c.tier_index];
                    return (
                      <li key={i} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-black truncate">{c.customer_name || '—'}</p>
                          {c.email && (
                            <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50 truncate mt-0.5" dir="ltr" style={{ textAlign: 'right' }}>
                              {c.email}
                            </p>
                          )}
                          <p className="text-[11px] font-bold text-ocean-700/60 dark:text-white/50 mt-0.5">
                            زيارة رقم {c.visit_number} • {tier?.label || `خصم ${c.discount_applied}%`}
                            {c.free_hour ? ' + ساعة مجانية' : ''}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-bold text-ocean-700/50 dark:text-white/40 whitespace-nowrap">
                          {c.claimed_at
                            ? new Date(c.claimed_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' })
                            : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <p className="text-center text-[11px] text-ocean-700/50 dark:text-white/40 font-medium">
              بتشوف اسم العميل وإيميله بس، من غير أي بيانات تانية عنه.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
