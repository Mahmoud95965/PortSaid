'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, Check, AlertTriangle, QrCode, MapPin, Clock } from 'lucide-react';
import { parseOfferScanPayload, formatNextClaimArabic } from '@/lib/offers';

interface OfferTier {
  label: string;
  discount: number;
  free_hour: boolean;
  requires_photo: boolean;
}

interface ScannerOffer {
  id: string;
  merchant_name: string;
  title_ar: string;
  place_id: string | null;
}

interface OfferScannerModalProps {
  offer: ScannerOffer;
  onClose: () => void;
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
 * ماسح QR بتاع العروض — بيتفتح من زر "الحصول علي العرض" في صفحة
 * العروض. بيفتح كاميرا الموبايل (الخلفية)، يقرأ كود QR المحل اللي
 * متعلق جوه المحل، يتأكد إنه كود العرض ده فعلاً، وبعدين يسجل الزيارة
 * (من غير حساب ومن غير أي بيانات شخصية — معرّف جهاز مجهول بس).
 * لو العرض مربوط بمحل، بيطلب الموقع عشان يتأكد إنك داخل المحل.
 */
export const OfferScannerModal: React.FC<OfferScannerModalProps> = ({ offer, onClose }) => {
  const [phase, setPhase] = useState<'scanning' | 'name' | 'claiming' | 'done' | 'error'>('scanning');
  const [message, setMessage] = useState<string>('');
  const [claim, setClaim] = useState<any>(null);
  const [scannedOfferId, setScannedOfferId] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(() => {
    try {
      return localStorage.getItem('ps_customer_name') || '';
    } catch {
      return '';
    }
  });
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);

  const stopScanner = async () => {
    try {
      const s = scannerRef.current;
      if (s) {
        if (s.isScanning) await s.stop();
        s.clear();
      }
    } catch {
      // تجاهل — الماسح ممكن يكون واقف أصلاً.
    }
    scannerRef.current = null;
  };

  const claimOffer = async (scannedId: string, name: string) => {
    if (scannedId !== offer.id) {
      setPhase('error');
      setMessage('الكود اللي مسحته مش بتاع العرض ده — اتأكد إنك بتمسح كود المحل الصح.');
      return;
    }
    const cleanName = (name || '').trim();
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

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      try {
        const scanner = new Html5Qrcode('offer-qr-reader');
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decodedText: string) => {
            if (handledRef.current || cancelled) return;
            handledRef.current = true;
            const scannedId = parseOfferScanPayload(decodedText) ?? '';
            await stopScanner();
            if (cancelled) return;
            if (scannedId !== offer.id) {
              setPhase('error');
              setMessage('الكود اللي مسحته مش بتاع العرض ده — اتأكد إنك بتمسح كود المحل الصح.');
              return;
            }
            // الكود صح — قبل ما نسجل الزيارة بناخد اسم العميل
            // (التاجر بيشوف الاسم بس عشان يتأكد منه في المحل).
            setScannedOfferId(scannedId);
            setPhase('name');
          },
          () => {}
        );
      } catch (e: any) {
        if (cancelled) return;
        setPhase('error');
        const name = e?.name || '';
        setMessage(
          name === 'NotAllowedError' || name === 'SecurityError'
            ? 'الكاميرا مقفولة — اسمح للموقع يستخدم الكاميرا من إعدادات المتصفح وجرّب تاني.'
            : 'تعذر فتح الكاميرا — اتأكد إن جهازك فيه كاميرا وإن المتصفح سامح بيها.'
        );
      }
    };
    start();
    return () => {
      cancelled = true;
      stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0c1622] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-sand-200 dark:border-[#1d2d3e]">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-amber-500" />
            <h3 className="font-black text-base">امسح كود المحل</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-ocean-700 dark:text-white/70 hover:bg-sand-100 dark:hover:bg-[#1d2d3e]" aria-label="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs sm:text-sm font-bold text-ocean-700 dark:text-white/80">
            {offer.merchant_name} — {offer.title_ar}
          </p>
          <p className="text-[11px] sm:text-xs text-ocean-700/60 dark:text-white/50 font-medium flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>وجّه الكاميرا لكود QR المتعلق جوه المحل عشان تحصل على العرض.</span>
          </p>

          {phase === 'scanning' && (
            <div className="rounded-2xl overflow-hidden bg-black">
              <div id="offer-qr-reader" className="w-full" />
            </div>
          )}

          {phase === 'name' && (
            <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] p-5 space-y-3">
              <p className="text-sm font-black text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                <span>الكود صح — دي زيارتك للعرض ده.</span>
              </p>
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
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => claimOffer(scannedOfferId, customerName)}
                  disabled={!customerName.trim()}
                  className="flex-1 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-black text-sm px-4 py-2.5 disabled:opacity-50"
                >
                  تأكيد الزيارة
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] font-bold text-sm px-4 py-2.5"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {phase === 'claiming' && (
            <div className="rounded-2xl bg-sand-50 dark:bg-[#152335] p-5 text-center">
              <Camera className="w-8 h-8 text-amber-500 mx-auto animate-pulse" />
              <p className="text-sm font-bold mt-2">{message}</p>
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
              <button
                type="button"
                onClick={onClose}
                className="mt-1 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-sm"
              >
                تمام
              </button>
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
              {claim.already_claimed && (
                <p className="text-[11px] text-ocean-700/60 dark:text-white/50 font-medium">
                  الزيارة دي كانت متسجلة قبل كده — مفيش خصم جديد اتسحب.
                </p>
              )}
              {claim.photo_tier && (
                <p className="text-[11px] text-violet-700 dark:text-violet-300 font-bold">
                  عايز خصم {claim.photo_tier.discount}%{claim.photo_tier.free_hour ? ' + ساعة مجانية' : ''}؟ صوّر المحل وارفع الصورة على الموقع واكتب كومنت عنه.
                </p>
              )}
              <button
                type="button"
                onClick={onClose}
                className="mt-1 px-5 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-sm"
              >
                تمام
              </button>
            </div>
          )}

          {phase === 'error' && (
            <div className="rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-5 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
              <p className="text-sm font-bold text-red-700 dark:text-red-300">{message}</p>
              <div className="flex gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => {
                    handledRef.current = false;
                    setPhase('scanning');
                    setMessage('');
                    window.location.reload();
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-red-500 hover:bg-red-400 text-white font-bold text-sm"
                >
                  جرّب تاني
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] font-bold text-sm"
                >
                  إغلاق
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
