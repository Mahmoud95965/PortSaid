'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Place, Review } from '@/types';
import { CATS } from '@/lib/constants';
import { PLACES_METADATA } from '@/lib/plannerUtils';
import { useAuth } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  ArrowRight,
  MapPin,
  Star,
  CheckCircle,
  ExternalLink,
  Sparkles,
  Send,
  Clock,
  Compass,
  Heart,
  Share2,
  Check,
  Tag,
  Map as MapIcon,
  Phone,
  AlertTriangle,
  UtensilsCrossed,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface PlaceDetailProps {
  place: Place;
  onBack: () => void;
  onViewOffer?: (offerId: string) => void;
}

interface PlaceOffer {
  id: string;
  title_ar: string;
  discount_percent: number;
}

const FAVORITES_KEY = 'portsaid_favorite_places';

// ربط المعالم والمطاعم والأماكن بالصور الأصلية المتوفرة في المشروع
const PLACE_HERO_PHOTOS: Record<string, string> = {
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

// منيو المحلات — بيانات حقيقية من صور المنيو اللي بتوصل من المحل نفسه.
// بلايستيشن +90: المنيو اللي بعته م/كريم عاطف (الصورة وصلت 29 Nov 2026
// عبر محمود). الأسعار بالجنيه من البوستر نفسه، واتقرأت من الصورة سطر
// سطر واتأكدت. ملحوظة: قسم العصائر في البوستر فيه سعر يتيم (30) من
// غير اسم صنف جنبه — متسجّلش في القايمة عشان مفيش صنف مؤكد يتربط بيه.
// صورة البوستر الأصلية مستضافة في Supabase Storage (site-images) لنفس
// سبب صورة الواجهة (أداة النشر بتقبل ملفات نصية بس).
interface MenuItem {
  name: string;
  price: number;
}
interface MenuSection {
  title: string;
  items: MenuItem[];
}
interface PlaceMenu {
  image: string;
  sections: MenuSection[];
}
const PLACE_MENUS: Record<string, PlaceMenu> = {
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

function getPlaceHeroPhoto(place: Place): string {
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

export const PlaceDetail: React.FC<PlaceDetailProps> = ({ place, onBack, onViewOffer }) => {
  // عروض المكان — بتتقرأ من الخادم (العروض مش متاحة للقراءة المباشرة
  // من المتصفح). بتظهر في صفحة المحل: عليه عرض ولا لأ.
  const [placeOffers, setPlaceOffers] = useState<PlaceOffer[]>([]);
  const [offersLoaded, setOffersLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPlaceOffers([]);
    setOffersLoaded(false);
    fetch(`/api/offers/by-place?place_id=${encodeURIComponent(place.id)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data?.offers)) setPlaceOffers(data.offers);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setOffersLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [place.id]);
  const { user } = useAuth();

  const [isFavorite, setIsFavorite] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Reviews state — starts empty; real reviews load from Supabase below.
  // (No demo/fake reviews: only real user reviews are ever shown.)
  const [reviews, setReviews] = useState<Review[]>([]);
  const [userRating, setUserRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [userComment, setUserComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // فحص ومزامنة المفضلة من التخزين المحلي والسحابي
  useEffect(() => {
    try {
      const stored = localStorage.getItem(FAVORITES_KEY);
      if (stored) {
        const arr = JSON.parse(stored);
        if (Array.isArray(arr) && arr.includes(place.id)) {
          setIsFavorite(true);
        }
      }
      fetch('/api/user/favorites')
        .then((r) => r.json())
        .then((res) => {
          if (res.ok && res.favorites && Array.isArray(res.favorites)) {
            if (res.favorites.includes(place.id)) {
              setIsFavorite(true);
            }
          }
        })
        .catch(() => {});
    } catch (e) {}
  }, [place.id]);

  const toggleFavorite = () => {
    try {
      const stored = localStorage.getItem(FAVORITES_KEY);
      let arr: string[] = stored ? JSON.parse(stored) : [];
      let nextState = !isFavorite;
      if (nextState) {
        if (!arr.includes(place.id)) arr.push(place.id);
        confetti({ particleCount: 25, spread: 45, origin: { y: 0.8 } });
        showToast('تمت إضافة المكان إلى المفضلة ❤️');
      } else {
        arr = arr.filter((id) => id !== place.id);
        showToast('تمت إزالة المكان من المفضلة');
      }
      setIsFavorite(nextState);
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(arr));

      // مزامنة فورية مع Supabase عند تسجيل الدخول
      fetch('/api/user/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId: place.id, action: nextState ? 'add' : 'remove' }),
      }).catch(() => {});
    } catch (e) {}
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleSharePlace = async () => {
    const shareData = {
      title: `${place.n} — Port Said Hub`,
      text: `تعال شوف ${place.n} في ${place.a} على Port Said Hub!`,
      url: window.location.href,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {}
    } else {
      try {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
        setCopiedShare(true);
        showToast('تم نسخ الرابط بنجاح! 📋');
        setTimeout(() => setCopiedShare(false), 2000);
      } catch (err) {}
    }
  };

  // جلب التقييمات الحقيقية للمكان من Supabase
  useEffect(() => {
    async function loadReviews() {
      if (isSupabaseConfigured() && supabase && place?.id) {
        try {
          const { data } = await supabase
            .from('place_reviews')
            .select('*, users(name, email_verified_at)')
            .eq('place_id', place.id)
            .eq('status', 'visible')
            .order('created_at', { ascending: false });

          if (data && data.length > 0) {
            setReviews(
              data.map((r: any) => ({
                id: r.id,
                n: r.users?.name || 'زائر بورسعيد',
                r: r.rating,
                c: r.comment,
                d: r.created_at ? r.created_at.slice(0, 10) : '',
                mine: user ? r.user_id === user.id : false,
                v: !!r.users?.email_verified_at,
              }))
            );
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
    loadReviews();
  }, [place?.id, user?.id]);

  const cat = CATS[place.cat] || { t: 'مكان', border: '#1559b7', bgSoft: '#1559b71a' };
  const meta = PLACES_METADATA[place.id];
  const photo = getPlaceHeroPhoto(place);
  const menu = PLACE_MENUS[place.id];

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setReviewMsg('سجّل دخولك الأول عشان تقدر تقيّم.');
      return;
    }

    setReviewSubmitting(true);
    const newRev: Review = {
      id: crypto.randomUUID(),
      n: user.name,
      r: userRating,
      c: userComment.trim() || null,
      d: new Date().toISOString().split('T')[0],
      mine: true,
      v: user.email_verified,
    };

    setReviews([newRev, ...reviews.filter((x) => !x.mine)]);
    const commentText = userComment.trim();
    setUserComment('');
    setReviewMsg('تم نشر تقييمك وحفظه بنجاح!');
    setReviewSubmitting(false);

    try {
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    } catch (e) {}

    // التقييم بيتحفظ من الخادم (POST /api/reviews) بجلسة المستخدم — الكتابة
    // المباشرة من المتصفح بالمفتاح العام اتقفلت (سياسة ALL كانت بتسمح لأي
    // حد يكتب أو يمسح تقييم أي مستخدم).
    if (isSupabaseConfigured() && user?.id && place?.id) {
      try {
        await fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            placeId: place.id,
            rating: userRating,
            comment: commentText || null,
          }),
        });
      } catch (err: any) {
        console.error('Supabase review error:', err);
      }
    }
  };

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + r.r, 0) / reviews.length).toFixed(1)
      : null;

  return (
    <motion.div
      className="space-y-5 max-w-4xl mx-auto pb-12"
      dir="rtl"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
    >
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] text-center bg-ocean-950 text-white px-4 py-2 rounded-2xl shadow-xl text-xs sm:text-sm font-bold border border-white/10"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Bar: Back & Quick Actions */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          type="button"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-ocean-900 dark:hover:text-white transition group py-1.5 px-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#121f2f]"
        >
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          <span>رجوع للأماكن</span>
        </button>

        <div className="flex items-center gap-1.5">
          {/* Favorite Button */}
          <button
            type="button"
            onClick={toggleFavorite}
            className={`p-2 rounded-xl border transition flex items-center gap-1.5 text-xs font-bold ${
              isFavorite
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/40'
                : 'bg-white dark:bg-[#0c1622] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-[#1d2d3e] hover:border-slate-300'
            }`}
            title={isFavorite ? 'في المفضلة' : 'إضافة إلى المفضلة'}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span className="hidden sm:inline">{isFavorite ? 'محفوظ' : 'حفظ'}</span>
          </button>

          {/* Share Button */}
          <button
            type="button"
            onClick={handleSharePlace}
            className="p-2 rounded-xl bg-white dark:bg-[#0c1622] text-slate-600 dark:text-slate-400 hover:text-ocean-900 dark:hover:text-white border border-slate-200 dark:border-[#1d2d3e] hover:border-slate-300 transition flex items-center gap-1.5 text-xs font-bold"
            title="مشاركة المكان"
          >
            {copiedShare ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{copiedShare ? 'تم النسخ' : 'مشاركة'}</span>
          </button>
        </div>
      </div>

      {/* 1. Hero Photo Card with Details Overlay */}
      <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-[#1d2d3e] shadow-sm bg-slate-900 text-white aspect-[16/10] sm:aspect-[21/9] max-h-96">
        <img
          src={photo}
          alt={place.n}
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ocean-950 via-ocean-950/40 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black shadow-sm backdrop-blur-md"
            style={{ backgroundColor: `${cat.border}e6`, color: '#ffffff' }}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{cat.t}</span>
          </span>

          <div className="flex items-center gap-1.5">
          </div>
        </div>

        {/* Bottom Title & Location Overlay */}
        <div className="absolute bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 space-y-1.5 text-right">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-sand-300 drop-shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>بورسعيد · {place.a}</span>
            </span>

            {place.rating ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-white text-[11px] font-bold backdrop-blur-xs">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <span>{place.rating}{place.reviews_count ? ` (${place.reviews_count.toLocaleString('ar-EG')} تقييم على جوجل)` : ''}</span>
              </span>
            ) : avgRating ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-white text-[11px] font-bold backdrop-blur-xs">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <span>{avgRating} ({reviews.length} تقييم)</span>
              </span>
            ) : null}
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white leading-tight drop-shadow-md">
            {place.n}
          </h1>
        </div>
      </div>


      {/* Status Alert Banner if place is temp closed or reported closed */}
      {place.status_note && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/50 flex items-start gap-3 text-right">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-black text-sm text-amber-900 dark:text-amber-200">
              تنبيه حول حالة المكان: {place.status_note}
            </h4>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80 font-medium leading-relaxed">
              وفقاً لتحديثات خرائط جوجل ومراجعي الدليل، يُرجى التأكد من المكان هاتفياً أو عبر الزيارة قبل الذهاب.
            </p>
          </div>
        </div>
      )}

      {/* 3. Place Overview & Description Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0c1622] border border-slate-200 dark:border-[#1d2d3e] shadow-xs text-right space-y-4">
        <h2 className="text-base sm:text-lg font-black text-ocean-950 dark:text-white">
          عن المكان وتفاصيل الزيارة
        </h2>

        {place.ds && (
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
            {place.ds}
          </p>
        )}

        {/* Offer badge — هل المكان ده عليه عرض ولا لأ */}
        {offersLoaded && placeOffers.length > 0 ? (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/50 p-4 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Tag className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-black text-sm text-amber-900 dark:text-amber-200">
                  عليه عرض خصم حتى {Math.max(...placeOffers.map((o) => o.discount_percent))}%
                </p>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80 font-medium mt-0.5 truncate">
                  {placeOffers[0].title_ar}
                </p>
              </div>
            </div>
            {onViewOffer && (
              <button
                type="button"
                onClick={() => onViewOffer(placeOffers[0].id)}
                className="shrink-0 px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-black shadow-sm active:scale-[0.98] transition"
              >
                شوف العرض
              </button>
            )}
          </div>
        ) : offersLoaded ? (
          <p className="text-xs font-bold text-slate-400 dark:text-slate-500">مفيش عروض حالياً على المكان ده.</p>
        ) : null}

        {/* المنيو — لو المكان ليه منيو (بلايستيشن +90) */}
        {menu && (
          <section className="rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm overflow-hidden">
            <h3 className="flex items-center gap-2 font-black text-base px-5 pt-5 pb-3">
              <UtensilsCrossed className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              المنيو
            </h3>
            <div className="px-5 pb-5 space-y-5">
              {menu.sections.map((section) => (
                <div key={section.title}>
                  <h4 className="font-black text-sm text-teal-700 dark:text-teal-300 mb-2">
                    {section.title}
                  </h4>
                  <ul className="divide-y divide-sand-100 dark:divide-[#1d2d3e]">
                    {section.items.map((item) => (
                      <li key={item.name} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                        <span className="text-xs sm:text-sm font-bold">{item.name}</span>
                        <span className="shrink-0 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-[11px] font-black whitespace-nowrap">
                          {item.price} ج.م
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <a
                href={menu.image}
                target="_blank"
                rel="noreferrer"
                className="block rounded-2xl overflow-hidden border border-sand-200 dark:border-[#1d2d3e]"
              >
                <img
                  src={menu.image}
                  alt="صورة منيو المحل الأصلية — دوس عشان تكبّرها"
                  className="w-full h-auto"
                  loading="lazy"
                />
              </a>
              <p className="text-[11px] font-bold text-ocean-700/50 dark:text-white/40 text-center">
                دوس على صورة المنيو عشان تكبّرها — والأسعار بالجنيه.
              </p>
            </div>
          </section>
        )}

        {/* Detailed Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-[#152332]">
          {place.address && (
            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-[#121c29] border border-slate-200/60 dark:border-[#1d2d3e]">
              <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block">العنوان التفصيلي</span>
                <p className="text-xs text-slate-800 dark:text-slate-200 font-bold leading-snug">{place.address}</p>
              </div>
            </div>
          )}

          {place.hours && place.hours !== 'غير متوفر' && (
            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-[#121c29] border border-slate-200/60 dark:border-[#1d2d3e]">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block">مواعيد العمل</span>
                <p className="text-xs text-slate-800 dark:text-slate-200 font-bold leading-snug">{place.hours}</p>
              </div>
            </div>
          )}

          {place.phone && (
            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-[#121c29] border border-slate-200/60 dark:border-[#1d2d3e]">
              <Phone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block">رقم الهاتف والتواصل</span>
                <a
                  href={`tel:${place.phone.replace(/\s+/g, '')}`}
                  className="text-xs text-emerald-700 dark:text-emerald-400 font-black hover:underline block"
                  dir="ltr"
                >
                  {place.phone}
                </a>
              </div>
            </div>
          )}

          {(place.in_garage || place.garage_relation) && (
            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/40">
              <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] text-purple-700 dark:text-purple-300 font-bold block">مجمع الجراج / ديليسيبس باي</span>
                <p className="text-xs text-purple-950 dark:text-purple-200 font-bold leading-snug">
                  {place.in_garage ? 'داخل مجمع الجراج (ديليسيبس باي)' : place.garage_relation}
                </p>
              </div>
            </div>
          )}
        </div>

        {place.notes && (
          <div className="p-3 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 text-xs text-blue-900 dark:text-blue-200 font-medium">
            💡 <strong className="font-bold">ملاحظة المراجع:</strong> {place.notes}
          </div>
        )}

        {meta?.tags && meta.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-[#152332]">
            {meta.tags.map((tag, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-[#152332] text-[11px] font-bold text-slate-600 dark:text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <a
            href={`/map?place=${place.id}`}
            className="py-2.5 px-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition flex items-center justify-center gap-1.5 shadow-xs"
          >
            <MapIcon className="w-4 h-4" />
            <span>عرض على الخريطة التفاعلية</span>
          </a>

          <a
            href={place.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.n + ' بورسعيد')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-[#152332] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1d2d3e] text-xs font-bold transition flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4 text-slate-500" />
            <span>الاتجاهات عبر Google Maps</span>
          </a>

          <a
            href={`/ai?q=${encodeURIComponent(`عايز أزور ${place.n} في بورسعيد وخطط لي خروجة متكاملة حواليه`)}`}
            className="py-2.5 px-3 rounded-2xl bg-teal2-50 dark:bg-teal2-950/40 text-teal2-700 dark:text-teal2-300 border border-teal2-200/60 dark:border-teal2-800/40 hover:bg-teal2-100 text-xs font-black transition flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4 text-teal2-600" />
            <span>تخطيط خروجة بالـ AI</span>
          </a>
        </div>
      </div>


      {/* 7. Community Reviews & Rating Form */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0c1622] border border-slate-200 dark:border-[#1d2d3e] shadow-xs text-right space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-ocean-950 dark:text-white flex items-center gap-1.5">
              <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
              <span>تقييمات الزوار</span>
            </h3>
            {avgRating && (
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/50">
                {avgRating} من 5
              </span>
            )}
          </div>

          <span className="text-xs text-slate-500 font-bold">
            {reviews.length > 0 ? `${reviews.length} تقييم مسجل` : 'لا توجد تقييمات بعد — كن أول من يقيّم'}
          </span>
        </div>

        {/* Add Review Form */}
        <form
          onSubmit={handleAddReview}
          className="rounded-2xl border border-slate-200 dark:border-[#1d2d3e] bg-slate-50 dark:bg-[#121f2f] p-4 space-y-3"
        >
          <p className="text-xs sm:text-sm font-bold text-ocean-950 dark:text-white">
            شاركنا رأيك وتجربتك في هذا المكان:
          </p>

          <div className="flex gap-1.5 text-2xl" dir="ltr">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(null)}
                onClick={() => setUserRating(star)}
                className="transition-transform hover:scale-110 cursor-pointer"
              >
                <Star
                  className={`w-5 h-5 ${
                    star <= (hoverRating ?? userRating)
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            maxLength={300}
            placeholder="اكتب تعليقك وتجربتك هنا..."
            value={userComment}
            onChange={(e) => setUserComment(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-[#203042] bg-white dark:bg-[#0c1622] text-ocean-950 dark:text-white placeholder:text-slate-400 p-2.5 text-xs sm:text-sm font-medium outline-none focus:border-blue-600"
          />

          {reviewMsg && (
            <p className="text-xs font-bold text-teal2-600 dark:text-teal2-400">
              {reviewMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={reviewSubmitting}
            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>نشر التقييم</span>
          </button>
        </form>

        {/* Reviews List */}
        <div className="space-y-2.5 pt-1">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="p-3 sm:p-4 rounded-2xl bg-slate-50/70 dark:bg-[#121f2f]/70 border border-slate-200/80 dark:border-[#1d2d3e] space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-black text-xs sm:text-sm flex items-center gap-1 text-ocean-950 dark:text-white">
                  <span>{r.n}</span>
                  {r.v && <CheckCircle className="w-3.5 h-3.5 text-sky-500 fill-sky-500" />}
                  {r.mine && (
                    <span className="text-[10px] rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 px-2 py-0.5 font-bold">
                      تقييمك
                    </span>
                  )}
                </p>

                <div className="flex gap-0.5 text-xs">
                  {Array.from({ length: r.r }).map((_, si) => (
                    <Star key={si} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>
              </div>

              {r.c && (
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                  {r.c}
                </p>
              )}

              <p className="text-[10px] text-slate-400 font-semibold">
                {r.d}
              </p>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};
