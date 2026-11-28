'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ADMIN_EMAIL, isAdminEmail } from '@/lib/auth/admin';
import {
  Gauge,
  Users,
  UserCheck,
  Shield,
  MapPin,
  Compass,
  Image as ImageIcon,
  MessageSquare,
  BarChart3,
  Percent,
  QrCode,
  Store,
  Video,
  Lock,
  Plus,
  Trash2,
  Edit,
  Mail,
  ShieldAlert,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Save,
  Upload,
  X,
} from 'lucide-react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { offerScanUrl } from '@/lib/offers';
import { HistoricalStory } from '@/types';

export const AdminDashboard: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('home');

  // Admin states — loaded only for the admin account from the server
  // (/api/admin/overview). Never hardcode real accounts or sample
  // businesses here: this component ships to every visitor's browser.
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [staffList, setStaffList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [placesList, setPlacesList] = useState<any[]>([]);
  const [activityLog, setActivityLog] = useState<any[]>([]);
  const [counts, setCounts] = useState({
    users: 0,
    placesActive: 0,
    placesTotal: 0,
    visits: 0,
    stories: 0,
    storiesPublished: 0,
    feedbackNew: 0,
    offersActive: 0,
  });

  // المقترحات والشكاوى — بتتقرأ من الخادم بس (مسار إداري محمي
  // /api/admin/feedback). جدول feedback بيتكتب من الخادم بس أصلاً
  // (POST /api/feedback)، والمتصفح ما بيقراهوش مباشرة أبداً.
  const [feedbackList, setFeedbackList] = useState<any[]>([]);
  const [feedbackCounts, setFeedbackCounts] = useState({ total: 0, new: 0 });
  const [feedbackKindFilter, setFeedbackKindFilter] = useState('all');
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('all');
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [updatingFeedbackId, setUpdatingFeedbackId] = useState<string | null>(null);

  const fetchFeedback = async () => {
    try {
      setLoadingFeedback(true);
      const params = new URLSearchParams();
      if (feedbackKindFilter !== 'all') params.set('kind', feedbackKindFilter);
      if (feedbackStatusFilter !== 'all') params.set('status', feedbackStatusFilter);
      const res = await fetch(`/api/admin/feedback?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.ok) {
        if (Array.isArray(data.feedback)) setFeedbackList(data.feedback);
        if (data.counts) {
          setFeedbackCounts(data.counts);
          setCounts((c) => ({ ...c, feedbackNew: data.counts.new ?? 0 }));
        }
      }
    } catch (e) {
      console.error('Error fetching feedback:', e);
    } finally {
      setLoadingFeedback(false);
    }
  };

  useEffect(() => {
    if (!user || !isAdminEmail(user.email)) return;
    fetchFeedback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, feedbackKindFilter, feedbackStatusFilter]);

  const handleFeedbackStatusChange = async (id: string, status: string) => {
    try {
      setUpdatingFeedbackId(id);
      const res = await fetch('/api/admin/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setFeedbackList((list) =>
          list.map((f) => (f.id === id ? { ...f, status } : f))
        );
        fetchFeedback();
      } else {
        alert(data.message || 'تعذر تحديث الحالة.');
      }
    } catch (e) {
      console.error('Error updating feedback status:', e);
      alert('تعذر تحديث الحالة.');
    } finally {
      setUpdatingFeedbackId(null);
    }
  };

  // ---------------------------------------------------------
  // العروض والخصومات — بتتقرأ وبتتكتب من الخادم بس (مسار إداري
  // محمي /api/admin/offers). جدول offers مفعّل عليه RLS من غير
  // أي سياسة عامة، فالمتصفح ما بيقراهوش مباشرة أبداً.
  // ---------------------------------------------------------
  type OfferTierForm = { label: string; discount: number | ''; free_hour: boolean; requires_photo: boolean };
  type OfferForm = {
    id?: string;
    merchant_name: string;
    title_ar: string;
    description_ar: string;
    discount_percent: number | '';
    place_id: string;
    is_active: boolean;
    claim_cooldown_hours: number | '';
    tiers: OfferTierForm[];
  };
  const emptyTier = (): OfferTierForm => ({ label: '', discount: '', free_hour: false, requires_photo: false });
  const emptyOfferForm = (): OfferForm => ({
    merchant_name: '',
    title_ar: '',
    description_ar: '',
    discount_percent: '',
    place_id: '',
    is_active: true,
    claim_cooldown_hours: '',
    tiers: [emptyTier()],
  });

  const [offersList, setOffersList] = useState<any[]>([]);
  const [offersCounts, setOffersCounts] = useState({ total: 0, active: 0 });
  const [offersActiveFilter, setOffersActiveFilter] = useState('all');
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [savingOffer, setSavingOffer] = useState(false);
  const [updatingOfferId, setUpdatingOfferId] = useState<string | null>(null);
  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<OfferForm | null>(null);

  const fetchOffers = async () => {
    try {
      setLoadingOffers(true);
      const params = new URLSearchParams();
      if (offersActiveFilter !== 'all') params.set('active', offersActiveFilter);
      const res = await fetch(`/api/admin/offers?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.ok) {
        if (Array.isArray(data.offers)) setOffersList(data.offers);
        if (data.counts) {
          setOffersCounts(data.counts);
          setCounts((c) => ({ ...c, offersActive: data.counts.active ?? 0 }));
        }
      }
    } catch (e) {
      console.error('Error fetching offers:', e);
    } finally {
      setLoadingOffers(false);
    }
  };

  useEffect(() => {
    if (!user || !isAdminEmail(user.email)) return;
    fetchOffers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, offersActiveFilter]);

  useEffect(() => {
    if (activeTab === 'offers') {
      fetchOffers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOffer) return;
    const discount = Number(editingOffer.discount_percent);
    if (!editingOffer.merchant_name.trim() || !editingOffer.title_ar.trim()) {
      alert('يرجى ملء اسم التاجر وعنوان العرض.');
      return;
    }
    if (!Number.isInteger(discount) || discount < 0 || discount > 100) {
      alert('نسبة الخصم لازم تكون رقم صحيح بين 0 و 100.');
      return;
    }
    const tiers = editingOffer.tiers.filter((t) => t.label.trim() !== '' || t.discount !== '');
    if (tiers.length === 0) {
      alert('لازم تضيف شريحة واحدة على الأقل.');
      return;
    }
    for (const t of tiers) {
      const d = Number(t.discount);
      if (!t.label.trim() || !Number.isInteger(d) || d < 0 || d > 100) {
        alert('كل شريحة لازم يكون ليها وصف وخصم صحيح بين 0 و 100.');
        return;
      }
    }
    const payload = {
      ...(editingOffer.id ? { id: editingOffer.id } : {}),
      merchant_name: editingOffer.merchant_name.trim(),
      title_ar: editingOffer.title_ar.trim(),
      description_ar: editingOffer.description_ar.trim() || null,
      discount_percent: discount,
      claim_cooldown_hours:
        typeof editingOffer.claim_cooldown_hours === 'number' ? editingOffer.claim_cooldown_hours : 0,
      place_id: editingOffer.place_id || null,
      is_active: editingOffer.is_active,
      tiers: tiers.map((t) => ({
        label: t.label.trim(),
        discount: Number(t.discount),
        free_hour: t.free_hour,
        requires_photo: t.requires_photo,
      })),
    };
    try {
      setSavingOffer(true);
      const res = await fetch('/api/admin/offers', {
        method: editingOffer.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setOfferFormOpen(false);
        setEditingOffer(null);
        fetchOffers();
      } else {
        alert(data.message || 'تعذر حفظ العرض.');
      }
    } catch (err) {
      console.error('Error saving offer:', err);
      alert('تعذر حفظ العرض.');
    } finally {
      setSavingOffer(false);
    }
  };

  const handleToggleOfferActive = async (offer: any) => {
    try {
      setUpdatingOfferId(offer.id);
      const res = await fetch('/api/admin/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: offer.id, is_active: !offer.is_active }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        fetchOffers();
      } else {
        alert(data.message || 'تعذر تحديث العرض.');
      }
    } catch (err) {
      console.error('Error toggling offer:', err);
      alert('تعذر تحديث العرض.');
    } finally {
      setUpdatingOfferId(null);
    }
  };

  const handleDeleteOffer = async (offer: any) => {
    if (!window.confirm(`متأكد إنك عايز تحذف عرض "${offer.title_ar}" نهائياً؟`)) return;
    try {
      setUpdatingOfferId(offer.id);
      const res = await fetch(`/api/admin/offers?id=${encodeURIComponent(offer.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        fetchOffers();
      } else {
        alert(data.message || 'تعذر حذف العرض.');
      }
    } catch (err) {
      console.error('Error deleting offer:', err);
      alert('تعذر حذف العرض.');
    } finally {
      setUpdatingOfferId(null);
    }
  };

  // QR العرض — نفس الكود اللي بيتولد في بوابة التجار: الرابط ثابت
  // لكل عرض (offerScanUrl)، فالصورة اللي هنا هي هي اللي هناك.
  const [qrOffer, setQrOffer] = useState<{ id: string; merchant_name: string; url: string; dataUrl: string } | null>(null);
  const [loadingQrId, setLoadingQrId] = useState<string | null>(null);

  // المطالبات — المسؤول بيشوف كل البيانات (الاسم، رقم الزيارة، الشريحة، التاريخ).
  const [claimsOpenId, setClaimsOpenId] = useState<string | null>(null);
  const [claimsByOffer, setClaimsByOffer] = useState<Record<string, any[]>>({});
  const [claimsLoadingId, setClaimsLoadingId] = useState<string | null>(null);
  const handleToggleClaims = async (offer: any) => {
    if (claimsOpenId === offer.id) {
      setClaimsOpenId(null);
      return;
    }
    setClaimsOpenId(offer.id);
    if (claimsByOffer[offer.id]) return;
    try {
      setClaimsLoadingId(offer.id);
      const res = await fetch(`/api/admin/offers/claims?offer_id=${encodeURIComponent(offer.id)}`);
      const data = await res.json();
      if (res.ok && data.ok) setClaimsByOffer((prev) => ({ ...prev, [offer.id]: data.claims || [] }));
    } catch (err) {
      console.error('Error loading offer claims:', err);
    } finally {
      setClaimsLoadingId(null);
    }
  };
  const handleShowOfferQr = async (offer: any) => {
    try {
      setLoadingQrId(offer.id);
      const url = offerScanUrl(offer.id);
      const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: 'M' });
      setQrOffer({ id: offer.id, merchant_name: offer.merchant_name || '', url, dataUrl });
    } catch (e) {
      console.error('Error generating offer QR:', e);
      alert('تعذر توليد كود QR.');
    } finally {
      setLoadingQrId(null);
    }
  };

  // ===== التجار (بوابة partners) — الحسابات بيعملها المسؤول بس =====
  const [merchants, setMerchants] = useState<any[]>([]);
  const [merchantsLoading, setMerchantsLoading] = useState(false);
  const [showMerchantForm, setShowMerchantForm] = useState(false);
  const [editingMerchant, setEditingMerchant] = useState<any | null>(null);
  const [merchantForm, setMerchantForm] = useState<{ name: string; email: string; password: string; offer_ids: string[] }>({
    name: '',
    email: '',
    password: '',
    offer_ids: [],
  });
  const [savingMerchant, setSavingMerchant] = useState(false);
  const [updatingMerchantId, setUpdatingMerchantId] = useState<string | null>(null);

  const fetchMerchants = async () => {
    setMerchantsLoading(true);
    try {
      const res = await fetch('/api/admin/merchants');
      const data = await res.json();
      if (res.ok && data.ok) setMerchants(data.merchants || []);
    } catch (err) {
      console.error('Error loading merchants:', err);
    } finally {
      setMerchantsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'merchants') {
      fetchMerchants();
      if (offersList.length === 0) fetchOffers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const openNewMerchantForm = () => {
    setEditingMerchant(null);
    setMerchantForm({ name: '', email: '', password: '', offer_ids: [] });
    setShowMerchantForm(true);
  };

  const openEditMerchantForm = (m: any) => {
    setEditingMerchant(m);
    setMerchantForm({
      name: m.name || '',
      email: m.email || '',
      password: '',
      offer_ids: (m.offers || []).map((o: any) => o.id),
    });
    setShowMerchantForm(true);
  };

  const handleSaveMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!merchantForm.name.trim() || !merchantForm.email.trim()) {
      alert('الاسم والإيميل مطلوبين.');
      return;
    }
    if (!editingMerchant && !merchantForm.password) {
      alert('كلمة السر مطلوبة لحساب جديد — انت اللي بتعيّنها للتاجر.');
      return;
    }
    setSavingMerchant(true);
    try {
      const res = await fetch('/api/admin/merchants', {
        method: editingMerchant ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingMerchant ? { id: editingMerchant.id } : {}),
          name: merchantForm.name.trim(),
          email: merchantForm.email.trim(),
          ...(merchantForm.password ? { password: merchantForm.password } : {}),
          offer_ids: merchantForm.offer_ids,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setShowMerchantForm(false);
        setEditingMerchant(null);
        setMerchantForm({ name: '', email: '', password: '', offer_ids: [] });
        fetchMerchants();
      } else {
        alert(data.message || 'تعذر حفظ التاجر.');
      }
    } catch (err) {
      console.error('Error saving merchant:', err);
      alert('تعذر حفظ التاجر.');
    } finally {
      setSavingMerchant(false);
    }
  };

  const handleToggleMerchantStatus = async (m: any) => {
    const next = m.status === 'active' ? 'suspended' : 'active';
    if (next === 'suspended' && !window.confirm(`متأكد إنك عايز توقف حساب "${m.name}"؟ جلساته هتتقفل فوراً.`)) return;
    try {
      setUpdatingMerchantId(m.id);
      const res = await fetch('/api/admin/merchants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: m.id, status: next }),
      });
      const data = await res.json();
      if (res.ok && data.ok) fetchMerchants();
      else alert(data.message || 'تعذر تغيير حالة التاجر.');
    } catch (err) {
      console.error('Error toggling merchant status:', err);
      alert('تعذر تغيير حالة التاجر.');
    } finally {
      setUpdatingMerchantId(null);
    }
  };

  const handleDeleteMerchant = async (m: any) => {
    if (!window.confirm(`متأكد إنك عايز تحذف حساب "${m.name}" نهائياً؟`)) return;
    try {
      setUpdatingMerchantId(m.id);
      const res = await fetch(`/api/admin/merchants?id=${encodeURIComponent(m.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.ok) fetchMerchants();
      else alert(data.message || 'تعذر حذف التاجر.');
    } catch (err) {
      console.error('Error deleting merchant:', err);
      alert('تعذر حذف التاجر.');
    } finally {
      setUpdatingMerchantId(null);
    }
  };

  // جلب كل بيانات لوحة التحكم من الخادم (مسار إداري محمي).
  // لا يقرأ المتصفح جداول Supabase مباشرة أبداً، ولا توجد أرقام
  // مكتوبة يدوياً هنا — كل قيمة معروضة تأتي من /api/admin/overview.
  useEffect(() => {
    async function fetchAdminData() {
      if (!user || !isAdminEmail(user.email)) return;
      try {
        const res = await fetch('/api/admin/overview');
        const data = await res.json();
        if (res.ok && data.ok) {
          if (data.counts) setCounts(data.counts);
          if (Array.isArray(data.staffList)) setStaffList(data.staffList);
          if (Array.isArray(data.users)) setUsersList(data.users);
          if (Array.isArray(data.places)) setPlacesList(data.places);
          if (Array.isArray(data.activityLog)) setActivityLog(data.activityLog);
        }
      } catch (e) {
        console.error('Error fetching admin data:', e);
      }
    }
    fetchAdminData();
  }, [user]);

  // ---------------------------------------------------------
  // Historical Stories State & Handlers
  // ---------------------------------------------------------
  const [stories, setStories] = useState<HistoricalStory[]>([]);
  const [loadingStories, setLoadingStories] = useState(false);
  const [editingStory, setEditingStory] = useState<Partial<HistoricalStory> | null>(null);
  const [storyFormOpen, setStoryFormOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const fetchStories = async () => {
    try {
      setLoadingStories(true);
      const res = await fetch('/api/historical-stories?all=true');
      const data = await res.json();
      if (data.ok && Array.isArray(data.stories)) {
        setStories(data.stories);
      }
    } catch (e) {
      console.error('Error fetching stories:', e);
    } finally {
      setLoadingStories(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      fetchStories();
    }
  }, [activeTab]);

  const handleSaveStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory || !editingStory.title_ar || !editingStory.summary_ar || !editingStory.content_ar || !editingStory.image_url) {
      alert('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    try {
      const res = await fetch('/api/historical-stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingStory),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStoryFormOpen(false);
        setEditingStory(null);
        fetchStories();
      } else {
        alert(data.message || 'فشل حفظ القصة.');
      }
    } catch (err) {
      alert('حدث خطأ أثناء حفظ القصة.');
    }
  };

  // رفع صورة الدليل من جهاز المسؤول إلى Supabase Storage — الرابط العام
  // الناتج بيتحط في حقل الصورة وبيتحفظ مع القصة. حقل المسار النصي يفضل
  // موجود للي يحب يلصق رابط جاهز.
  const handleUploadStoryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingStory) return;
    setUploadingImage(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('folder', 'guides');
      const res = await fetch('/api/admin/upload-image', { method: 'POST', body: form });
      const data = await res.json();
      if (res.ok && data.ok && data.url) {
        setEditingStory({ ...editingStory, image_url: data.url });
      } else {
        alert(data.message || 'فشل رفع الصورة.');
      }
    } catch {
      alert('حدث خطأ أثناء رفع الصورة.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteStory = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه القصة التاريخية؟')) return;
    try {
      const res = await fetch(`/api/historical-stories?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStories((prev) => prev.filter((s) => s.id !== id));
      } else {
        alert(data.message || 'فشل حذف القصة.');
      }
    } catch (err) {
      alert('حدث خطأ أثناء الحذف.');
    }
  };

  const handleTogglePublishStory = async (story: HistoricalStory) => {
    try {
      const res = await fetch('/api/historical-stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...story,
          is_published: !story.is_published,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStories((prev) =>
          prev.map((s) => (s.id === story.id ? { ...s, is_published: !story.is_published } : s))
        );
      }
    } catch (err) {
      console.error('Error toggling story publish:', err);
    }
  };

  const isOwner = user?.role === 'owner';

  const ROLE_LABELS: Record<string, string> = {
    owner: 'المالك',
    admin: 'مشرف',
    merchant: 'تاجر',
    user: 'مستخدم',
  };

  const CATEGORY_LABELS: Record<string, string> = {
    food: 'مطاعم',
    cafe: 'مقاهي',
    fun: 'ترفيه',
    housing: 'سكن',
    transport: 'مواصلات',
    shop: 'تسوق',
    sport: 'رياضة',
    sweets: 'حلويات',
  };

  const filteredUsers = usersList.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [u.name, u.email, u.phone].some((v) => (v || '').toLowerCase().includes(q));
    const matchesStatus = userStatusFilter === 'all' || u.status === userStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const placesByCategory = placesList.reduce<Record<string, number>>((acc, p) => {
    const key = p.category || 'أخرى';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const usersByRole = usersList.reduce<Record<string, number>>((acc, u) => {
    const key = u.role || 'user';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  // 1. Loading Guard
  if (loading) {
    return (
      <div className="min-h-screen bg-sand-50 dark:bg-[#071322] flex items-center justify-center p-4" dir="rtl">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-blue-600/10 text-blue-600 dark:text-blue-400 grid place-items-center animate-pulse">
            <Shield className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">جارٍ التحقق من الصلاحيات الأمنية...</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">يرجى الانتظار لحظات للتحقق من هوية المسؤول</p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Strict Security Access Guard (exclusively the admin account).
  // Cosmetic defense-in-depth only: the real enforcement is the
  // server-side gate in src/app/admin/page.tsx + the admin API routes.
  if (!user || !isAdminEmail(user.email)) {
    return (
      <div className="min-h-screen bg-sand-50 dark:bg-[#071322] flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full bg-white dark:bg-[#0c1622] rounded-3xl p-6 sm:p-8 border border-red-200 dark:border-red-950/60 shadow-2xl text-center space-y-5">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-red-500/10 text-red-600 dark:text-red-400 grid place-items-center border border-red-500/20">
            <ShieldAlert className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-black">
              <Lock className="w-3.5 h-3.5" />
              <span>403 Forbidden · منطقة محمية</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">
              غير مصرح بالدخول
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
              هذه الصفحة مخصصة حصرياً للمسؤول المعتمد لمنصة <strong className="text-slate-900 dark:text-white">Port Said Hub</strong> (<span dir="ltr" className="font-mono text-teal2-600 dark:text-teal2-400">{ADMIN_EMAIL}</span>). حسابك الحالي لا يمتلك الصلاحيات الإدارية المطلوبة.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center gap-3 justify-center">
            <Link
              href="/"
              className="w-full sm:w-auto px-5 py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs sm:text-sm hover:opacity-90 transition shadow"
            >
              العودة للصفحة الرئيسية
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sand-50 dark:bg-[#071322] text-ocean-900 dark:text-white transition-colors" dir="rtl">
      {/* Top Bar */}
      <div className="hero-bg text-white p-4 sm:p-5 shadow-lg border-b border-white/20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-10 h-10 rounded-2xl bg-white/20 grid place-items-center hover:bg-white/30 transition shadow"
            >
              <img src="/assets/logo/icon-192.png" alt="" className="w-6 h-6 object-contain" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-2xl font-black">لوحة التحكم الإدارية</h1>
                <span className="px-2 py-0.5 rounded-md bg-sand-400 text-ocean-950 text-[10px] font-black">
                  {user.role === 'owner' ? 'المالك الرئيسي' : 'مشرف معتمد'}
                </span>
              </div>
              <p className="text-xs text-white/80">
                Port Said Hub · مرحباً بك يا {user.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-white/15 border border-white/30 text-white font-bold text-xs sm:text-sm hover:bg-white/25 transition"
            >
              العودة للموقع
            </Link>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setActiveTab('home')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'home'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'users'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>الحسابات</span>
          </button>

          {isOwner && (
            <button
              onClick={() => setActiveTab('staff')}
              className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
                activeTab === 'staff'
                  ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                  : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>فريق الإدارة</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab('places')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'places'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>الأماكن</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'stats'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>الإحصائيات</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'history'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>الدليل التاريخي (استكشف)</span>
          </button>

          <button
            onClick={() => setActiveTab('feedback')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border relative ${
              activeTab === 'feedback'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>المقترحات والشكاوى</span>
            {feedbackCounts.new > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-black flex items-center justify-center">
                {feedbackCounts.new.toLocaleString('ar-EG')}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('offers')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'offers'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <Percent className="w-4 h-4" />
            <span>العروض والخصومات</span>
          </button>

          <button
            onClick={() => setActiveTab('merchants')}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
              activeTab === 'merchants'
                ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>التجار</span>
          </button>

          {isOwner && (
            <button
              onClick={() => setActiveTab('logs')}
              className={`px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition flex items-center gap-2 border ${
                activeTab === 'logs'
                  ? 'bg-gradient-to-r from-ocean-800 to-teal2-700 text-white border-transparent shadow-md'
                  : 'bg-white dark:bg-[#0c1622] text-ocean-900 dark:text-white border-sand-200 dark:border-[#1d2d3e] hover:border-teal2-500'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>سجل الموقع</span>
            </button>
          )}
        </div>

        {/* Tab Content: Home Overview */}
        {activeTab === 'home' && (
          <div className="space-y-6 pop-in">
            {/* Stats Cards — real counts from /api/admin/overview, never hardcoded */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">المستخدمين المسجلين</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-ocean-900 dark:text-white">{counts.users.toLocaleString('ar-EG')}</p>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">الأماكن النشطة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-teal2-600 dark:text-teal2-400">{counts.placesActive.toLocaleString('ar-EG')}</p>
                <p className="text-[11px] text-ocean-700/60 dark:text-white/50 font-bold mt-1">من إجمالي {counts.placesTotal.toLocaleString('ar-EG')} مكان</p>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">إجمالي الزيارات المؤكدة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-ocean-700 dark:text-ocean-300">{counts.visits.toLocaleString('ar-EG')}</p>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">القصص التاريخية المنشورة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-teal2-600 dark:text-teal2-400">{counts.storiesPublished.toLocaleString('ar-EG')}</p>
                <p className="text-[11px] text-ocean-700/60 dark:text-white/50 font-bold mt-1">من إجمالي {counts.stories.toLocaleString('ar-EG')} قصة</p>
              </div>

              <button
                onClick={() => setActiveTab('feedback')}
                className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e] text-right hover:border-teal2-500 transition"
              >
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">مقترحات وشكاوى جديدة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-red-500">{counts.feedbackNew.toLocaleString('ar-EG')}</p>
                <p className="text-[11px] text-ocean-700/60 dark:text-white/50 font-bold mt-1">اضغط لعرض المقترحات والشكاوى</p>
              </button>

              <button
                onClick={() => setActiveTab('offers')}
                className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e] text-right hover:border-teal2-500 transition"
              >
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">عروض نشطة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-amber-500">{counts.offersActive.toLocaleString('ar-EG')}</p>
                <p className="text-[11px] text-ocean-700/60 dark:text-white/50 font-bold mt-1">اضغط لإدارة العروض والخصومات</p>
              </button>

            </div>
          </div>
        )}

        {/* Tab Content: Users — real accounts from the server */}
        {activeTab === 'users' && (
          <div className="space-y-4 pop-in">
            <div className="flex gap-3 flex-wrap">
              <div className="flex-1 min-w-[200px] relative">
                <input
                  type="text"
                  placeholder="ابحث بالاسم أو البريد أو الهاتف..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full rounded-2xl border border-sand-200 dark:border-[#1d2d3e] bg-white dark:bg-[#0c1622] px-4 py-2.5 text-sm text-ocean-950 dark:text-white placeholder:text-slate-400 outline-none focus:border-teal2-500 font-medium"
                />
              </div>
              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value)}
                className="rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-teal2-500 font-bold"
              >
                <option value="all">كل الحالات</option>
                <option value="active">نشط</option>
                <option value="suspended">موقوف</option>
              </select>
            </div>

            <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">
              عرض {filteredUsers.length.toLocaleString('ar-EG')} من إجمالي {usersList.length.toLocaleString('ar-EG')} حساب
            </p>

            <div className="rounded-3xl bg-white dark:bg-[#0c1622] shadow overflow-hidden border border-sand-200/60 dark:border-[#1d2d3e]">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-sand-100 dark:bg-[#212d37] text-xs font-black text-ocean-900 dark:text-white">
                    <tr>
                      <th className="p-4">الاسم</th>
                      <th className="p-4">الهاتف / البريد</th>
                      <th className="p-4">الرتبة</th>
                      <th className="p-4">تاريخ التسجيل</th>
                      <th className="p-4">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200/60 dark:divide-[#2a2a2a] text-ocean-900 dark:text-white">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                          {usersList.length === 0
                            ? 'لا يوجد مستخدمون مسجلون بعد.'
                            : 'لا توجد نتائج مطابقة للبحث.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-sand-50 dark:hover:bg-[#1d1d1d] transition">
                          <td className="p-4 font-bold">
                            <Link href={`/admin/users/${u.id}`} className="hover:text-teal2-600 hover:underline">
                              {u.name || '—'}
                            </Link>
                          </td>
                          <td className="p-4">
                            <div className="font-medium" dir="ltr">{u.phone || '—'}</div>
                            <div className="text-xs text-ocean-700/60 dark:text-white/50" dir="ltr">{u.email || ''}</div>
                          </td>
                          <td className="p-4 font-bold">{ROLE_LABELS[u.role] || u.role || '—'}</td>
                          <td className="p-4 font-medium" dir="ltr">{u.created_at || '—'}</td>
                          <td className="p-4">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                u.status === 'active'
                                  ? 'bg-teal2-100 text-teal2-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {u.status === 'active' ? 'نشط' : 'موقوف'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content: Staff — real owner/admin accounts from the server */}
        {activeTab === 'staff' && (
          <div className="space-y-4 pop-in">
            <h3 className="text-xl font-black">فريق الإدارة</h3>
            <p className="text-xs text-ocean-700/70 dark:text-white/60">
              الحسابات التي تحمل رتبة مالك أو مشرف في قاعدة البيانات.
            </p>
            <div className="rounded-3xl bg-white dark:bg-[#0c1622] shadow overflow-hidden border border-sand-200/60 dark:border-[#1d2d3e]">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-sand-100 dark:bg-[#212d37] text-xs font-black text-ocean-900 dark:text-white">
                    <tr>
                      <th className="p-4">الاسم</th>
                      <th className="p-4">الهاتف / البريد</th>
                      <th className="p-4">الرتبة</th>
                      <th className="p-4">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200/60 dark:divide-[#2a2a2a] text-ocean-900 dark:text-white">
                    {staffList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                          لا توجد حسابات إدارية أخرى مسجلة.
                        </td>
                      </tr>
                    ) : (
                      staffList.map((s) => (
                        <tr key={s.id} className="hover:bg-sand-50 dark:hover:bg-[#1d1d1d] transition">
                          <td className="p-4 font-bold">
                            <Link href={`/admin/users/${s.id}`} className="hover:text-teal2-600 hover:underline">
                              {s.name || '—'}
                            </Link>
                          </td>
                          <td className="p-4">
                            <div className="font-medium" dir="ltr">{s.phone || '—'}</div>
                            <div className="text-xs text-ocean-700/60 dark:text-white/50" dir="ltr">{s.email || ''}</div>
                          </td>
                          <td className="p-4 font-bold">{ROLE_LABELS[s.role] || s.role || '—'}</td>
                          <td className="p-4">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                s.status === 'active'
                                  ? 'bg-teal2-100 text-teal2-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {s.status === 'active' ? 'نشط' : 'موقوف'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content: Places — real rows from Supabase */}
        {activeTab === 'places' && (
          <div className="space-y-4 pop-in">
            <h3 className="text-xl font-black">الأماكن</h3>
            <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">
              {counts.placesTotal.toLocaleString('ar-EG')} مكان مسجل، منها {counts.placesActive.toLocaleString('ar-EG')} نشط
            </p>
            <div className="rounded-3xl bg-white dark:bg-[#0c1622] shadow overflow-hidden border border-sand-200/60 dark:border-[#1d2d3e]">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-sand-100 dark:bg-[#212d37] text-xs font-black text-ocean-900 dark:text-white">
                    <tr>
                      <th className="p-4">الاسم</th>
                      <th className="p-4">التصنيف</th>
                      <th className="p-4">المنطقة</th>
                      <th className="p-4">الحالة</th>
                      <th className="p-4">تاريخ الإضافة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200/60 dark:divide-[#2a2a2a] text-ocean-900 dark:text-white">
                    {placesList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                          لا توجد أماكن مسجلة بعد.
                        </td>
                      </tr>
                    ) : (
                      placesList.map((p) => (
                        <tr key={p.id} className="hover:bg-sand-50 dark:hover:bg-[#1d1d1d] transition">
                          <td className="p-4 font-bold">{p.name || '—'}</td>
                          <td className="p-4 font-medium">{CATEGORY_LABELS[p.category] || p.category || '—'}</td>
                          <td className="p-4 font-medium">{p.area || '—'}</td>
                          <td className="p-4">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                p.status === 'active'
                                  ? 'bg-teal2-100 text-teal2-700'
                                  : 'bg-sand-100 text-sand-700'
                              }`}
                            >
                              {p.status === 'active' ? 'نشط' : p.status || '—'}
                            </span>
                          </td>
                          <td className="p-4 font-medium" dir="ltr">{p.created_at || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content: Stats — real aggregates from the server */}
        {activeTab === 'stats' && (
          <div className="space-y-6 pop-in">
            <h3 className="text-xl font-black">الإحصائيات</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">المستخدمون</p>
                <p className="text-2xl sm:text-3xl font-black mt-2">{counts.users.toLocaleString('ar-EG')}</p>
              </div>
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">الأماكن النشطة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2 text-teal2-600 dark:text-teal2-400">{counts.placesActive.toLocaleString('ar-EG')}</p>
              </div>
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">الزيارات المؤكدة</p>
                <p className="text-2xl sm:text-3xl font-black mt-2">{counts.visits.toLocaleString('ar-EG')}</p>
              </div>
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e]">
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-bold">القصص التاريخية</p>
                <p className="text-2xl sm:text-3xl font-black mt-2">{counts.stories.toLocaleString('ar-EG')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e] space-y-3">
                <h4 className="font-black text-sm">الأماكن حسب التصنيف</h4>
                {Object.keys(placesByCategory).length === 0 ? (
                  <p className="text-xs text-slate-500 font-medium">لا توجد أماكن مسجلة بعد.</p>
                ) : (
                  Object.entries(placesByCategory).map(([cat, n]) => (
                    <div key={cat} className="flex items-center justify-between text-sm">
                      <span className="font-bold">{CATEGORY_LABELS[cat] || cat}</span>
                      <span className="font-black">{n.toLocaleString('ar-EG')}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e] space-y-3">
                <h4 className="font-black text-sm">المستخدمون حسب الرتبة</h4>
                {Object.keys(usersByRole).length === 0 ? (
                  <p className="text-xs text-slate-500 font-medium">لا يوجد مستخدمون مسجلون بعد.</p>
                ) : (
                  Object.entries(usersByRole).map(([role, n]) => (
                    <div key={role} className="flex items-center justify-between text-sm">
                      <span className="font-bold">{ROLE_LABELS[role] || role}</span>
                      <span className="font-black">{n.toLocaleString('ar-EG')}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}


        {/* Tab Content: Historical Stories Management */}
        {activeTab === 'history' && (
          <div className="space-y-6 pop-in">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-black">إدارة الدليل التاريخي لبورسعيد</h3>
                <p className="text-xs text-ocean-700/70 dark:text-white/60">
                  إضافة وتعديل وترتيب ونشر القصص التاريخية والمعالم الموثقة في صفحة استكشف.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingStory({
                    title_ar: '',
                    era_year: '',
                    summary_ar: '',
                    content_ar: '',
                    image_url: '/assets/port-said/hero-01.webp',
                    sort_order: stories.length + 1,
                    is_published: true,
                  });
                  setStoryFormOpen(true);
                }}
                className="px-4 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة قصة تاريخية جديدة</span>
              </button>
            </div>

            {/* Story Edit / Create Form Modal */}
            {storyFormOpen && editingStory && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-300 dark:border-[#1d2d3e] shadow-lg space-y-4">
                <div className="flex items-center justify-between border-b pb-3 border-sand-200 dark:border-[#1d2d3e]">
                  <h4 className="font-black text-base">
                    {editingStory.id ? 'تعديل قصة تاريخية' : 'إضافة قصة تاريخية جديدة'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setStoryFormOpen(false);
                      setEditingStory(null);
                    }}
                    className="p-1 rounded-xl text-ocean-700 dark:text-white/70"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveStory} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold mb-1">عنوان القصة التاريخية *</label>
                      <input
                        type="text"
                        value={editingStory.title_ar || ''}
                        onChange={(e) => setEditingStory({ ...editingStory, title_ar: e.target.value })}
                        placeholder="مثال: فنار بورسعيد التاريخي..."
                        className="ps-input"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">العام / الحقبة الزمنية</label>
                      <input
                        type="text"
                        value={editingStory.era_year || ''}
                        onChange={(e) => setEditingStory({ ...editingStory, era_year: e.target.value })}
                        placeholder="مثال: 1869 م"
                        className="ps-input"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1">مسار أو رابط الصورة *</label>
                      <input
                        type="text"
                        value={editingStory.image_url || ''}
                        onChange={(e) => setEditingStory({ ...editingStory, image_url: e.target.value })}
                        placeholder="/assets/port-said/... أو رابط"
                        className="ps-input font-mono"
                        required
                      />
                      <div className="flex items-center gap-2 mt-2">
                        <label
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-black cursor-pointer ${
                            uploadingImage
                              ? 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                              : 'bg-teal2-600 hover:bg-teal2-500 text-white'
                          }`}
                        >
                          <Upload className="w-4 h-4" />
                          {uploadingImage ? 'جاري الرفع...' : 'رفع صورة من الجهاز'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            disabled={uploadingImage}
                            onChange={handleUploadStoryImage}
                          />
                        </label>
                        <span className="text-[10px] text-slate-500">JPG / PNG / WebP / GIF — حتى 5 ميجا، بتتحفظ في Supabase</span>
                      </div>
                      {editingStory.image_url ? (
                        <img
                          src={editingStory.image_url}
                          alt="معاينة صورة الدليل"
                          className="mt-2 w-32 h-20 object-cover rounded-xl border"
                        />
                      ) : null}
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">ترتيب الظهور (رقم)</label>
                      <input
                        type="number"
                        value={editingStory.sort_order ?? 1}
                        onChange={(e) => setEditingStory({ ...editingStory, sort_order: parseInt(e.target.value, 10) || 1 })}
                        className="ps-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">الملخص القصير *</label>
                    <textarea
                      rows={2}
                      value={editingStory.summary_ar || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, summary_ar: e.target.value })}
                      className="ps-input"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">المحتوى التاريخي الكامل *</label>
                    <textarea
                      rows={5}
                      value={editingStory.content_ar || ''}
                      onChange={(e) => setEditingStory({ ...editingStory, content_ar: e.target.value })}
                      className="ps-input"
                      required
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="isPublishedCheck"
                      checked={editingStory.is_published !== false}
                      onChange={(e) => setEditingStory({ ...editingStory, is_published: e.target.checked })}
                      className="w-4 h-4 rounded text-teal2-600"
                    />
                    <label htmlFor="isPublishedCheck" className="text-xs font-bold select-none cursor-pointer">
                      منشور في صفحة الاستكشاف العامة
                    </label>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStoryFormOpen(false);
                        setEditingStory(null);
                      }}
                      className="px-4 py-2 rounded-xl border text-xs font-bold"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-xs flex items-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      <span>حفظ القصة</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Stories Table */}
            <div className="rounded-3xl bg-white dark:bg-[#0c1622] shadow border border-sand-200/60 dark:border-[#1d2d3e] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-sand-100/60 dark:bg-[#1f1f1f] text-ocean-700 dark:text-white/70 font-black">
                    <tr>
                      <th className="p-3.5">الترتيب</th>
                      <th className="p-3.5">الصورة</th>
                      <th className="p-3.5">العنوان</th>
                      <th className="p-3.5">الحقبة</th>
                      <th className="p-3.5">الحالة</th>
                      <th className="p-3.5 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200/50 dark:divide-[#2a2a2a]">
                    {loadingStories ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-xs">جاري التحميل...</td>
                      </tr>
                    ) : stories.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-xs">لا توجد قصص مسجلة حالياً.</td>
                      </tr>
                    ) : (
                      stories.map((story) => (
                        <tr key={story.id} className="hover:bg-sand-50 dark:hover:bg-[#1d1d1d] transition">
                          <td className="p-3.5 font-black text-teal2-600">{story.sort_order}</td>
                          <td className="p-3.5">
                            <img src={story.image_url} alt="" className="w-12 h-9 object-cover rounded-lg border" />
                          </td>
                          <td className="p-3.5 font-bold max-w-xs truncate">{story.title_ar}</td>
                          <td className="p-3.5 font-bold text-sand-500">{story.era_year || '-'}</td>
                          <td className="p-3.5">
                            <button
                              type="button"
                              onClick={() => handleTogglePublishStory(story)}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                story.is_published
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {story.is_published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                              <span>{story.is_published ? 'منشور' : 'مخفي'}</span>
                            </button>
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStory(story);
                                  setStoryFormOpen(true);
                                }}
                                className="p-1.5 rounded-lg bg-sand-100 dark:bg-[#252525] text-ocean-800 dark:text-sand-300 hover:bg-sand-200"
                                title="تعديل"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStory(story.id)}
                                className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 hover:bg-red-100"
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content: Suggestions & Complaints — real rows from /api/admin/feedback */}
        {activeTab === 'feedback' && (
          <div className="space-y-4 pop-in">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-xl font-black">المقترحات والشكاوى</h3>
                <p className="text-xs text-ocean-700/70 dark:text-white/60">
                  {feedbackCounts.total > 0
                    ? `إجمالي ${feedbackCounts.total.toLocaleString('ar-EG')} رسالة، منها ${feedbackCounts.new.toLocaleString('ar-EG')} جديدة.`
                    : 'رسائل المستخدمين (اقتراحات وشكاوى) — أحدث 100 رسالة.'}
                </p>
              </div>
              <button
                onClick={fetchFeedback}
                disabled={loadingFeedback}
                className="px-4 py-2 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] text-sm font-bold hover:border-teal2-500 transition disabled:opacity-50"
              >
                {loadingFeedback ? 'جارٍ التحديث…' : 'تحديث'}
              </button>
            </div>

            <div className="flex gap-2 flex-wrap">
              <select
                value={feedbackKindFilter}
                onChange={(e) => setFeedbackKindFilter(e.target.value)}
                className="px-3 py-2 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] text-sm font-bold"
              >
                <option value="all">كل الأنواع</option>
                <option value="suggestion">اقتراحات فقط</option>
                <option value="complaint">شكاوى فقط</option>
              </select>
              <select
                value={feedbackStatusFilter}
                onChange={(e) => setFeedbackStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] text-sm font-bold"
              >
                <option value="all">كل الحالات</option>
                <option value="new">جديدة</option>
                <option value="in_progress">قيد المعالجة</option>
                <option value="resolved">تمت المعالجة</option>
              </select>
            </div>

            <div className="rounded-3xl bg-white dark:bg-[#0c1622] shadow overflow-hidden border border-sand-200/60 dark:border-[#1d2d3e]">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-sand-100 dark:bg-[#212d37] text-xs font-black text-ocean-900 dark:text-white">
                    <tr>
                      <th className="p-4">التاريخ</th>
                      <th className="p-4">المرسل</th>
                      <th className="p-4">النوع</th>
                      <th className="p-4">الرسالة</th>
                      <th className="p-4">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200/60 dark:divide-[#2a2a2a] text-ocean-900 dark:text-white">
                    {loadingFeedback && feedbackList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                          جارٍ تحميل المقترحات والشكاوى…
                        </td>
                      </tr>
                    ) : feedbackList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                          لا توجد مقترحات أو شكاوى بعد.
                        </td>
                      </tr>
                    ) : (
                      feedbackList.map((f) => (
                        <tr key={f.id} className="hover:bg-sand-50 dark:hover:bg-[#1d1d1d] transition align-top">
                          <td className="p-4 font-medium text-xs whitespace-nowrap" dir="ltr">
                            {f.created_at ? f.created_at.slice(0, 19).replace('T', ' ') : '—'}
                          </td>
                          <td className="p-4">
                            <p className="font-bold">{f.user_name || '—'}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400" dir="ltr">{f.user_email || ''}</p>
                          </td>
                          <td className="p-4">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                                f.kind === 'complaint'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                                  : 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300'
                              }`}
                            >
                              {f.kind === 'complaint' ? 'شكوى' : 'اقتراح'}
                            </span>
                          </td>
                          <td className="p-4 text-sm font-medium max-w-md whitespace-pre-wrap break-words">{f.message || '—'}</td>
                          <td className="p-4">
                            <select
                              value={f.status || 'new'}
                              onChange={(e) => handleFeedbackStatusChange(f.id, e.target.value)}
                              disabled={updatingFeedbackId === f.id}
                              className="px-2.5 py-1.5 rounded-xl bg-sand-100 dark:bg-[#212d37] text-xs font-bold disabled:opacity-50"
                            >
                              <option value="new">جديدة</option>
                              <option value="in_progress">قيد المعالجة</option>
                              <option value="resolved">تمت المعالجة</option>
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content: Offers & Discounts — admin-managed */}
        {activeTab === 'offers' && (
          <div className="space-y-4 pop-in">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-xl font-black">العروض والخصومات</h3>
                <p className="text-xs text-ocean-700/70 dark:text-white/60">
                  {offersCounts.total > 0
                    ? `إجمالي ${offersCounts.total.toLocaleString('ar-EG')} عرض، منها ${offersCounts.active.toLocaleString('ar-EG')} نشطة تظهر في صفحة العروض والبانر.`
                    : 'أضف عروض التجار بنفسك — العرض النشط بيظهر على طول في صفحة العروض والبانر الرئيسي.'}
                </p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={fetchOffers}
                  disabled={loadingOffers}
                  className="px-4 py-2 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] text-sm font-bold hover:border-teal2-500 transition disabled:opacity-50"
                >
                  {loadingOffers ? 'جارٍ التحديث…' : 'تحديث'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOffer(emptyOfferForm());
                    setOfferFormOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة عرض جديد</span>
                </button>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <select
                value={offersActiveFilter}
                onChange={(e) => setOffersActiveFilter(e.target.value)}
                className="px-3 py-2 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] text-sm font-bold"
              >
                <option value="all">كل العروض</option>
                <option value="true">نشطة فقط</option>
                <option value="false">متوقفة فقط</option>
              </select>
            </div>

            {/* Offer Add / Edit Form */}
            {offerFormOpen && editingOffer && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-300 dark:border-[#1d2d3e] shadow-lg space-y-4">
                <div className="flex items-center justify-between border-b pb-3 border-sand-200 dark:border-[#1d2d3e]">
                  <h4 className="font-black text-base">
                    {editingOffer.id ? 'تعديل عرض' : 'إضافة عرض جديد'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setOfferFormOpen(false);
                      setEditingOffer(null);
                    }}
                    className="p-1 rounded-xl text-ocean-700 dark:text-white/70"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveOffer} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1">اسم التاجر / المحل *</label>
                      <input
                        type="text"
                        value={editingOffer.merchant_name}
                        onChange={(e) => setEditingOffer({ ...editingOffer, merchant_name: e.target.value })}
                        placeholder="مثال: الفلسطيني"
                        className="ps-input"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">عنوان العرض *</label>
                      <input
                        type="text"
                        value={editingOffer.title_ar}
                        onChange={(e) => setEditingOffer({ ...editingOffer, title_ar: e.target.value })}
                        placeholder="مثال: عرض الفلسطيني — خصومات الزيارات"
                        className="ps-input"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">وصف خدمة مقدم العرض (بيظهر في صفحة العروض)</label>
                    <textarea
                      value={editingOffer.description_ar}
                      onChange={(e) => setEditingOffer({ ...editingOffer, description_ar: e.target.value })}
                      placeholder="مثال: كافيه ومطعم عائلي على الكورنيش — مشروبات، حلويات شرقية، وقعدة هادية على القناة."
                      rows={2}
                      className="ps-input resize-y"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1">نسبة الخصم % (الظاهرة في البانر) *</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={editingOffer.discount_percent}
                        onChange={(e) =>
                          setEditingOffer({
                            ...editingOffer,
                            discount_percent: e.target.value === '' ? '' : Number(e.target.value),
                          })
                        }
                        placeholder="20"
                        className="ps-input"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">ربط بمحل على الموقع (اختياري)</label>
                      <select
                        value={editingOffer.place_id}
                        onChange={(e) => setEditingOffer({ ...editingOffer, place_id: e.target.value })}
                        className="ps-input"
                      >
                        <option value="">بدون ربط — عرض مستقل</option>
                        {placesList.map((p: any) => (
                          <option key={p.id} value={p.id}>
                            {p.name || p.id}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-500 mt-1">لو ربطته بمحل، زر "شوف صفحة المحل" هيظهر في صفحة العروض.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1">مسموح بالمطالبة مرة كل كام ساعة؟ (0 = من غير حد يومي)</label>
                      <input
                        type="number"
                        min={0}
                        max={720}
                        value={editingOffer.claim_cooldown_hours}
                        onChange={(e) =>
                          setEditingOffer({
                            ...editingOffer,
                            claim_cooldown_hours: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)),
                          })
                        }
                        placeholder="0"
                        className="ps-input"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">مثال: 24 = مرة واحدة في اليوم (الفلسطيني). 0 = العميل يقدر يطالب في أي وقت.</p>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-sm font-bold cursor-pointer w-fit">
                    <input
                      type="checkbox"
                      checked={editingOffer.is_active}
                      onChange={(e) => setEditingOffer({ ...editingOffer, is_active: e.target.checked })}
                      className="w-4 h-4 accent-teal-600"
                    />
                    عرض نشط (يظهر في صفحة العروض والبانر)
                  </label>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-bold">شرائح العرض *</label>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingOffer({ ...editingOffer, tiers: [...editingOffer.tiers, emptyTier()] })
                        }
                        className="px-3 py-1.5 rounded-xl bg-teal2-600 hover:bg-teal2-500 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        إضافة شريحة
                      </button>
                    </div>
                    <div className="space-y-3">
                      {editingOffer.tiers.map((tier, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-sand-50 dark:bg-[#111c29] border border-sand-200 dark:border-[#1d2d3e] p-3 space-y-3"
                        >
                          <div className="flex gap-3 flex-wrap sm:flex-nowrap">
                            <div className="flex-1 min-w-[200px]">
                              <label className="block text-[11px] font-bold mb-1">وصف الشريحة *</label>
                              <input
                                type="text"
                                value={tier.label}
                                onChange={(e) => {
                                  const tiers = [...editingOffer.tiers];
                                  tiers[idx] = { ...tiers[idx], label: e.target.value };
                                  setEditingOffer({ ...editingOffer, tiers });
                                }}
                                placeholder="مثال: زيارة المكان أول مرة"
                                className="ps-input"
                              />
                            </div>
                            <div className="w-24">
                              <label className="block text-[11px] font-bold mb-1">خصم % *</label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={tier.discount}
                                onChange={(e) => {
                                  const tiers = [...editingOffer.tiers];
                                  tiers[idx] = {
                                    ...tiers[idx],
                                    discount: e.target.value === '' ? '' : Number(e.target.value),
                                  };
                                  setEditingOffer({ ...editingOffer, tiers });
                                }}
                                placeholder="20"
                                className="ps-input"
                              />
                            </div>
                            <div className="flex items-end pb-1">
                              <button
                                type="button"
                                disabled={editingOffer.tiers.length <= 1}
                                onClick={() => {
                                  const tiers = editingOffer.tiers.filter((_, i) => i !== idx);
                                  setEditingOffer({ ...editingOffer, tiers });
                                }}
                                className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-30"
                                title="حذف الشريحة"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <div className="flex gap-4 flex-wrap">
                            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={tier.free_hour}
                                onChange={(e) => {
                                  const tiers = [...editingOffer.tiers];
                                  tiers[idx] = { ...tiers[idx], free_hour: e.target.checked };
                                  setEditingOffer({ ...editingOffer, tiers });
                                }}
                                className="w-4 h-4 accent-teal-600"
                              />
                              ساعة مجانية
                            </label>
                            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={tier.requires_photo}
                                onChange={(e) => {
                                  const tiers = [...editingOffer.tiers];
                                  tiers[idx] = { ...tiers[idx], requires_photo: e.target.checked };
                                  setEditingOffer({ ...editingOffer, tiers });
                                }}
                                className="w-4 h-4 accent-teal-600"
                              />
                              يشترط صورة وكومنت
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingOffer}
                      className="px-5 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-sm flex items-center gap-2 shadow disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      {savingOffer ? 'جارٍ الحفظ…' : editingOffer.id ? 'حفظ التعديلات' : 'حفظ العرض'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOfferFormOpen(false);
                        setEditingOffer(null);
                      }}
                      className="px-5 py-2.5 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] font-bold text-sm hover:border-teal2-500 transition"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Offers List */}
            {loadingOffers && offersList.length === 0 ? (
              <p className="text-center text-sm text-slate-500 dark:text-slate-400 font-medium py-8">
                جارٍ تحميل العروض…
              </p>
            ) : offersList.length === 0 ? (
              <p className="text-center text-sm text-slate-500 dark:text-slate-400 font-medium py-8">
                لا توجد عروض بعد — اضغط "إضافة عرض جديد" عشان تضيف أول عرض.
              </p>
            ) : (
              <div className="space-y-4">
                {offersList.map((o: any) => (
                  <div
                    key={o.id}
                    className="rounded-3xl bg-white dark:bg-[#0c1622] p-5 shadow border border-sand-200/60 dark:border-[#1d2d3e] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-black text-base">{o.merchant_name}</h4>
                          <span
                            className={`text-[11px] font-black px-2.5 py-1 rounded-full ${
                              o.is_active
                                ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {o.is_active ? 'نشط' : 'متوقف'}
                          </span>
                          {o.discount_percent > 0 && (
                            <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                              خصم حتى {o.discount_percent}%
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-ocean-700 dark:text-white/80 mt-1">{o.title_ar}</p>
                        {o.description_ar && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{o.description_ar}</p>
                        )}
                        {o.place_name && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">مرتبط بمحل: {o.place_name}</p>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleClaims(o)}
                          className="px-2.5 py-2 rounded-xl text-xs font-black text-teal2-700 dark:text-teal2-300 hover:bg-teal-50 dark:hover:bg-teal-900/30"
                        >
                          المطالبات ({typeof o.claims_count === 'number' ? o.claims_count : 0})
                        </button>
                        <button
                          type="button"
                          disabled={loadingQrId === o.id}
                          onClick={() => handleShowOfferQr(o)}
                          className="p-2 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/30 disabled:opacity-50"
                          title="عرض كود QR"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOffer({
                              id: o.id,
                              merchant_name: o.merchant_name || '',
                              title_ar: o.title_ar || '',
                              description_ar: o.description_ar || '',
                              discount_percent: typeof o.discount_percent === 'number' ? o.discount_percent : '',
                              claim_cooldown_hours: typeof o.claim_cooldown_hours === 'number' ? o.claim_cooldown_hours : 0,
                              place_id: o.place_id || '',
                              is_active: o.is_active !== false,
                              tiers: Array.isArray(o.tiers) && o.tiers.length > 0
                                ? o.tiers.map((t: any) => ({
                                    label: t.label || '',
                                    discount: typeof t.discount === 'number' ? t.discount : '',
                                    free_hour: t.free_hour === true,
                                    requires_photo: t.requires_photo === true,
                                  }))
                                : [emptyTier()],
                            });
                            setOfferFormOpen(true);
                          }}
                          className="p-2 rounded-xl text-ocean-700 dark:text-white/80 hover:bg-sand-100 dark:hover:bg-[#1d2d3e]"
                          title="تعديل"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={updatingOfferId === o.id}
                          onClick={() => handleToggleOfferActive(o)}
                          className="p-2 rounded-xl text-ocean-700 dark:text-white/80 hover:bg-sand-100 dark:hover:bg-[#1d2d3e] disabled:opacity-50"
                          title={o.is_active ? 'إيقاف العرض' : 'تفعيل العرض'}
                        >
                          {o.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          disabled={updatingOfferId === o.id}
                          onClick={() => handleDeleteOffer(o)}
                          className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-50"
                          title="حذف العرض"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {Array.isArray(o.tiers) && o.tiers.length > 0 && (
                      <div className="space-y-1.5">
                        {o.tiers.map((t: any, i: number) => (
                          <div key={i} className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="w-5 h-5 rounded-full bg-sand-100 dark:bg-[#212d37] font-black flex items-center justify-center shrink-0">
                              {(i + 1).toLocaleString('ar-EG')}
                            </span>
                            <span className="font-bold">{t.label}</span>
                            <span className="font-black px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300">
                              خصم {t.discount}%
                            </span>
                            {t.free_hour && (
                              <span className="font-black px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                                ساعة مجانية
                              </span>
                            )}
                            {t.requires_photo && (
                              <span className="font-black px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300">
                                صورة وكومنت
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {claimsOpenId === o.id && (
                      <div className="mt-3 rounded-2xl bg-sand-50 dark:bg-[#152335] p-3 space-y-2">
                        <p className="text-xs font-black">المطالبات — كل البيانات (الاسم، رقم الزيارة، الشريحة، التاريخ)</p>
                        {claimsLoadingId === o.id ? (
                          <p className="text-xs font-bold text-ocean-700/70 dark:text-white/60">جارٍ التحميل…</p>
                        ) : (claimsByOffer[o.id] || []).length === 0 ? (
                          <p className="text-xs font-bold text-ocean-700/70 dark:text-white/60">لسه مفيش مطالبات على العرض ده.</p>
                        ) : (
                          <ul className="space-y-1.5">
                            {(claimsByOffer[o.id] || []).map((c: any) => (
                              <li key={c.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold">
                                <span className="text-ocean-900 dark:text-white">{c.customer_name || '—'}</span>
                                <span className="text-ocean-700/60 dark:text-white/50">زيارة رقم {c.visit_number}</span>
                                <span className="rounded-full bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] px-2 py-0.5 text-[11px]">
                                  {o.tiers?.[c.tier_index]?.label || `شريحة ${c.tier_index + 1}`} — خصم {c.discount_applied}%{c.free_hour ? ' + ساعة' : ''}
                                </span>
                                <span className="text-ocean-700/50 dark:text-white/40">
                                  {c.claimed_at ? c.claimed_at.slice(0, 10) : ''}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      أُضيف {o.created_at ? o.created_at.slice(0, 10) : '—'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* QR العرض — نفس الكود اللي في بوابة التجار */}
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
                    اطبع الكود ده وحطّه جوه المحل — العميل بيمسحه من زر "الحصول علي العرض" والزيارة بتتسجل. الكود ده هو هو اللي التاجر بيشوفه في بوابة partners.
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
        )}

        {/* Tab Content: Merchants (Partners Portal) */}
        {activeTab === 'merchants' && (
          <div className="space-y-4 pop-in">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black flex items-center gap-2">
                  <Store className="w-5 h-5 text-amber-500" />
                  <span>التجار — بوابة partners</span>
                </h3>
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-medium mt-1">
                  حسابات التجار بيعملها المسؤول بس — الإيميل وكلمة السر بتتعيّن هنا، والتاجر بيدخل بيها من partners.port-said-hub.site وبيشوف عروضه هو بس.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewMerchantForm}
                className="px-4 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white text-sm font-bold flex items-center gap-1 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة تاجر</span>
              </button>
            </div>

            {showMerchantForm && (
              <form
                onSubmit={handleSaveMerchant}
                className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] p-4 sm:p-5 space-y-4"
              >
                <h4 className="font-black text-base">{editingMerchant ? `تعديل: ${editingMerchant.name}` : 'تاجر جديد'}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">اسم التاجر *</label>
                    <input
                      type="text"
                      value={merchantForm.name}
                      onChange={(e) => setMerchantForm({ ...merchantForm, name: e.target.value })}
                      placeholder="مثال: الفلسطيني"
                      className="ps-input"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">الإيميل *</label>
                    <input
                      type="email"
                      value={merchantForm.email}
                      onChange={(e) => setMerchantForm({ ...merchantForm, email: e.target.value })}
                      placeholder="name@example.com"
                      dir="ltr"
                      className="ps-input text-left"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    كلمة السر {editingMerchant ? '(سيبها فاضية لو مش عايز تغيّرها — تغييرها بيقفل جلسات التاجر فوراً)' : '* (انت اللي بتعيّنها للتاجر)'}
                  </label>
                  <input
                    type="password"
                    value={merchantForm.password}
                    onChange={(e) => setMerchantForm({ ...merchantForm, password: e.target.value })}
                    placeholder="12 حرف على الأقل — حروف كبيرة وصغيرة وأرقام ورموز"
                    className="ps-input"
                    required={!editingMerchant}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">العروض اللي التاجر ده يشوفها</label>
                  {offersList.length === 0 ? (
                    <p className="text-xs font-bold text-ocean-700/60 dark:text-white/50">لسه مفيش عروض — ضيف عروض من تبويب العروض والخصومات الأول.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {offersList.map((o: any) => (
                        <label key={o.id} className="flex items-center gap-2 text-sm font-bold cursor-pointer rounded-2xl border border-sand-200 dark:border-[#1d2d3e] px-3 py-2">
                          <input
                            type="checkbox"
                            checked={merchantForm.offer_ids.includes(o.id)}
                            onChange={(e) =>
                              setMerchantForm({
                                ...merchantForm,
                                offer_ids: e.target.checked
                                  ? [...merchantForm.offer_ids, o.id]
                                  : merchantForm.offer_ids.filter((id) => id !== o.id),
                              })
                            }
                            className="w-4 h-4 accent-teal-600"
                          />
                          <span>{o.merchant_name} — {o.title_ar}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingMerchant}
                    className="px-5 py-2.5 rounded-2xl bg-teal2-600 hover:bg-teal2-500 text-white font-bold text-sm disabled:opacity-50"
                  >
                    {savingMerchant ? 'جارٍ الحفظ…' : editingMerchant ? 'حفظ التعديلات' : 'إنشاء الحساب'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMerchantForm(false);
                      setEditingMerchant(null);
                    }}
                    className="px-5 py-2.5 rounded-2xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] font-bold text-sm"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}

            {merchantsLoading ? (
              <p className="text-sm font-bold text-ocean-700/70 dark:text-white/60">جارٍ تحميل التجار…</p>
            ) : merchants.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] p-6 text-center">
                <p className="font-black">لسه مفيش تجار</p>
                <p className="text-xs text-ocean-700/70 dark:text-white/60 font-medium mt-1">اضغط "إضافة تاجر" وعيّن الإيميل وكلمة السر واربط العروض.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {merchants.map((m: any) => (
                  <div key={m.id} className="rounded-3xl bg-white dark:bg-[#0f1a28] border border-sand-200 dark:border-[#1d2d3e] shadow-sm p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="font-black text-base">{m.name}</h4>
                        <p className="text-xs text-ocean-700/70 dark:text-white/60 font-medium mt-0.5" dir="ltr">{m.email}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black ${m.status === 'active' ? 'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300' : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'}`}>
                            {m.status === 'active' ? 'نشط' : 'موقوف'}
                          </span>
                          {(m.offers || []).length > 0 ? (
                            (m.offers || []).map((o: any) => (
                              <span key={o.id} className="inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-black">
                                {o.merchant_name} — {o.title_ar}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] font-bold text-ocean-700/50 dark:text-white/40">من غير عروض مربوطة</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditMerchantForm(m)}
                          className="p-2 rounded-xl text-ocean-700 dark:text-white/70 hover:bg-sand-100 dark:hover:bg-[#1d2d3e]"
                          title="تعديل"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={updatingMerchantId === m.id}
                          onClick={() => handleToggleMerchantStatus(m)}
                          className="p-2 rounded-xl text-ocean-700 dark:text-white/70 hover:bg-sand-100 dark:hover:bg-[#1d2d3e] disabled:opacity-50"
                          title={m.status === 'active' ? 'إيقاف الحساب' : 'تفعيل الحساب'}
                        >
                          {m.status === 'active' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          disabled={updatingMerchantId === m.id}
                          onClick={() => handleDeleteMerchant(m)}
                          className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-50"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">
                      أُضيف {m.created_at ? m.created_at.slice(0, 10) : '—'} — بيدخل من partners.port-said-hub.site بالإيميل وكلمة السر اللي عيّنتها.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Content: Community Memories Moderation */}
        {/* Tab Content: Site Log — real activity rows from Supabase */}
        {activeTab === 'logs' && (
          <div className="space-y-4 pop-in">
            <h3 className="text-xl font-black">سجل الموقع</h3>
            <p className="text-xs text-ocean-700/70 dark:text-white/60">
              أحدث أنشطة الموقع المسجلة في قاعدة البيانات (آخر 50 حدثاً).
            </p>
            <div className="rounded-3xl bg-white dark:bg-[#0c1622] shadow overflow-hidden border border-sand-200/60 dark:border-[#1d2d3e]">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-sand-100 dark:bg-[#212d37] text-xs font-black text-ocean-900 dark:text-white">
                    <tr>
                      <th className="p-4">الوقت</th>
                      <th className="p-4">الفاعل</th>
                      <th className="p-4">الرتبة</th>
                      <th className="p-4">الحدث</th>
                      <th className="p-4">التفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200/60 dark:divide-[#2a2a2a] text-ocean-900 dark:text-white">
                    {activityLog.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 font-medium">
                          لا توجد أحداث مسجلة بعد.
                        </td>
                      </tr>
                    ) : (
                      activityLog.map((log) => (
                        <tr key={log.id} className="hover:bg-sand-50 dark:hover:bg-[#1d1d1d] transition">
                          <td className="p-4 font-medium text-xs" dir="ltr">
                            {log.created_at ? log.created_at.slice(0, 19).replace('T', ' ') : '—'}
                          </td>
                          <td className="p-4 font-bold">{log.actor_name || '—'}</td>
                          <td className="p-4 font-medium">{ROLE_LABELS[log.actor_role] || log.actor_role || '—'}</td>
                          <td className="p-4">
                            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sand-100 text-sand-700">
                              {log.tag || '—'}
                            </span>
                          </td>
                          <td className="p-4 text-xs font-medium max-w-xs">{log.description || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
