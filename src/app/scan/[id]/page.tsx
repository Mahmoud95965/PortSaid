'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { QrCode, Percent, Clock, Camera, Check, AlertTriangle, MapPin, ArrowLeft } from 'lucide-react';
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
}

function getDeviceId(): string {
  try {
    const existing = localStorage.getItem('ps_device_id');
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem('ps_device_id', id);
    return id;
  } catch {
    return `anon-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  }
}

/**
 * صفحة مسح QR — الرابط الثابت اللي بيتولد منه كود QR كل عرض
 * ({site}/scan/{offerId}). العميل بيوصلها لما يمسح الكود بكاميرا
 * موبايله العادية (من غير التطبيق)، أو من زر "الحصول علي العرض".
 * من هنا بيقدر يسجل زيارته بنفس قواعد المطالبة: من غير حساب ومن
 * غير أي بيانات شخصية، ولو العرض مربوط بمحل لازم يكون داخل المحل.
 */
export default function ScanOfferPage() {
  const params = useParams();
  const offerId = typeof params?.id === 'string' ? params.id : '';
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<'idle' | 'claiming' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [claim, setClaim] = useState<any>(null);
  const [customerName, setCustomerName] = useState<string>(() => {
    try {
      return localStorage.getItem('ps_customer_name') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!offerId) {
      setLoading(false);
      return;
    }
    fetch('/api/offers')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.offers)) {
          setOffer(data.offers.find((o: Offer) => o.id === offerId) ?? null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [offerId]);

  const handleClaim = async () => {
    if (!offer) return;
    const cleanName = (customerName || '').trim();
    if (!cleanName) {
      setPhase('error');
      setMessage('اكتب اسمك عشان التاجر يتأكد منك في المحل.');
      return;
    }
    try {
      localStorage.setItem('ps_customer_name', cleanName);
    } catch {}
    setPhase('claiming');
    setMessage('جارٍ تسجيل زيارتك…');

    let latitude: number | null = null;
    let longitude: number | null = null;
    if (offer.place_id) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 });
        });
        latitude = pos.coords.latitude;
        longitude = pos.coords.longitude;
      } catch {
        setPhase('error');
        setMessage('فعّل الموقع من المتصفح عشان نتأكد إنك داخل المحل.');
        return;
      }
    }

    try {
      const res = await fetch('/api/offers/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offer_id: offer.id,
          device_id: getDeviceId(),
          customer_name: cleanName,
          ...(latitude !== null ? { latitude, longitude } : {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setClaim({
          ...data.claim,
          already_claimed_today: !!data.already_claimed_today,
          next_claim_at: data.next_claim_at ?? null,
        });
        setPhase('done');
      } else {
        setPhase('error');
        setMessage(data.message || 'تعذر تسجيل الزيارة — جرّب تاني.');
      }
    } catch {
      setPhase('error');
      setMessage('تعذر الاتصال — اتأكد من النت وجرّب تاني.');
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] dark:bg-[#0a141f] text-ocean-900 dark:text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-amber-500 shrink-0" />
            <h1 className="font-black text-lg">عرض من Port Said Hub</h1>
          </div>

          {loading ? (
            <p className="text-sm font-bold text-ocean-700/80 dark:text-white/60">جارٍ تحميل العرض…</p>
          ) : !offer ? (
            <div className="space-y-3 text-center">
              <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
              <p className="font-black">العرض ده غير موجود أو متوقف حالياً.</p>
              <a href="/" className="inline-flex items-center gap-1.5 rounded-2xl bg-teal2-600 text-white text-sm font-black px-4 py-2.5">
                <ArrowLeft className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </a>
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-black text-xl leading-tight">{offer.merchant_name}</h2>
                <p className="text-sm text-ocean-700/80 dark:text-white/60 font-medium mt-0.5">{offer.title_ar}</p>
                {offer.description_ar && (
                  <p className="text-sm text-ocean-700/70 dark:text-white/60 leading-relaxed mt-2">{offer.description_ar}</p>
                )}
              </div>

              {offer.discount_percent > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-black">
                  <Percent className="w-3.5 h-3.5" />
                  <span>خصم حتى {offer.discount_percent}%</span>
                </span>
              )}
              {offer.claim_cooldown_hours > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-3 py-1 text-xs font-black text-ocean-700 dark:text-white/80">
                  <Clock className="w-3.5 h-3.5" />
                  <span>تقدر تحصل على العرض {formatCooldownArabic(offer.claim_cooldown_hours)}</span>
                </span>
              )}

              {offer.tiers.length > 0 && (
                <ol className="space-y-2">
                  {offer.tiers.map((tier, i) => (
                    <li key={i} className="flex items-start gap-2.5 rounded-2xl bg-sand-50 dark:bg-[#152335] px-3 py-2.5">
                      <span className="shrink-0 w-6 h-6 rounded-full bg-teal2-600 text-white grid place-items-center text-[11px] font-black mt-0.5">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold leading-relaxed">{tier.label}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[11px] font-black text-teal2-700 dark:text-teal2-300">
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
              )}

              {phase === 'idle' && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">اسمك (التاجر هيشوف الاسم ده بس عشان يتأكد منك في المحل)</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="اكتب اسمك"
                      maxLength={100}
                      className="w-full rounded-2xl border border-sand-200 dark:border-[#1d2d3e] bg-white dark:bg-[#0c1622] px-3 py-2.5 text-sm font-bold outline-none focus:border-teal2-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleClaim}
                    disabled={!customerName.trim()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 text-[#3d2a06] text-sm font-black px-4 py-3 shadow-md hover:brightness-110 transition active:scale-[0.98] disabled:opacity-50"
                  >
                    <QrCode className="w-5 h-5" />
                    <span>سجّل زيارتي واحصل على العرض</span>
                  </button>
                  {offer.place_id && (
                    <p className="text-[11px] text-ocean-700/60 dark:text-white/50 font-medium flex items-center gap-1 justify-center">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>لازم تكون داخل المحل — هنطلب موقعك للتأكيد بس، ومش بنحفظه.</span>
                    </p>
                  )}
                </div>
              )}

              {phase === 'claiming' && (
                <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] p-5 text-center">
                  <p className="text-sm font-bold">{message}</p>
                </div>
              )}

              {phase === 'done' && claim && claim.already_claimed_today && (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-5 text-center space-y-2">
                  <span className="w-12 h-12 rounded-full bg-amber-500 text-white grid place-items-center mx-auto">
                    <Clock className="w-6 h-6" />
                  </span>
                  <p className="font-black text-base text-amber-700 dark:text-amber-300">
                    حصلت على العرض ده بالفعل
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-ocean-700 dark:text-white/80">
                    خصمك النهاردة كان {claim.discount}%{claim.free_hour ? ' + ساعة مجانية' : ''} — {claim.tier_label}
                  </p>
                  {claim.next_claim_at && (
                    <p className="text-xs sm:text-sm font-bold text-ocean-700 dark:text-white/80">
                      تقدر تستخدم العرض تاني {formatNextClaimArabic(claim.next_claim_at)}
                    </p>
                  )}
                </div>
              )}

              {phase === 'done' && claim && !claim.already_claimed_today && (
                <div className="rounded-2xl bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 p-5 text-center space-y-2">
                  <span className="w-12 h-12 rounded-full bg-teal2-600 text-white grid place-items-center mx-auto">
                    <Check className="w-6 h-6" />
                  </span>
                  <p className="font-black text-base text-teal-700 dark:text-teal-300">
                    مبروك! خصم {claim.discount}% {claim.free_hour ? '+ ساعة مجانية' : ''}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-ocean-700 dark:text-white/80">
                    {claim.tier_label}
                    {claim.visit_number ? ` — دي زيارتك رقم ${claim.visit_number} للعرض ده.` : ''}
                  </p>
                  {claim.photo_tier && (
                    <p className="text-[11px] text-violet-700 dark:text-violet-300 font-bold">
                      عايز خصم {claim.photo_tier.discount}%{claim.photo_tier.free_hour ? ' + ساعة مجانية' : ''}؟ صوّر المحل وارفع الصورة على الموقع واكتب كومنت عنه.
                    </p>
                  )}
                </div>
              )}

              {phase === 'error' && (
                <div className="rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-5 text-center space-y-3">
                  <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
                  <p className="text-sm font-bold text-red-700 dark:text-red-300">{message}</p>
                  <button
                    type="button"
                    onClick={() => setPhase('idle')}
                    className="px-5 py-2.5 rounded-2xl bg-red-500 hover:bg-red-400 text-white font-bold text-sm"
                  >
                    جرّب تاني
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        <p className="text-center text-[11px] text-ocean-700/50 dark:text-white/40 font-medium">
          Port Said Hub — العرض ده من غير حساب ومن غير أي بيانات شخصية.
        </p>
      </div>
    </div>
  );
}
