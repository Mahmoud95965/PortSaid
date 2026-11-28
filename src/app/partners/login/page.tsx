'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Store, Lock, Mail } from 'lucide-react';

/**
 * صفحة دخول التجار — بوابة partners.
 * الدخول بإيميل وكلمة سر بيعيّنهم المسؤول بس (مفيش تسجيل ذاتي).
 * لو التاجر مسجل دخول أصلاً بيتحول للوحة التحكم على طول.
 */
export default function PartnersLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    fetch('/api/partners/me')
      .then((res) => res.json())
      .then((data) => {
        if (data?.ok) router.replace('/partners');
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/partners/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        router.replace('/partners');
      } else {
        setError(data.message || 'تعذر تسجيل الدخول.');
      }
    } catch {
      setError('تعذر الاتصال — اتأكد من النت وجرّب تاني.');
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#f6f1e7] dark:bg-[#0a141f] flex items-center justify-center p-4">
        <p className="text-sm font-bold text-ocean-700/80 dark:text-white/60">جارٍ التحميل…</p>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#f6f1e7] dark:bg-[#0a141f] text-ocean-900 dark:text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#0c1622] border border-sand-200 dark:border-[#1d2d3e] shadow-xl p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <span className="w-14 h-14 rounded-3xl bg-amber-100 dark:bg-amber-950/60 grid place-items-center mx-auto">
              <Store className="w-7 h-7 text-amber-600 dark:text-amber-400" />
            </span>
            <h1 className="font-black text-xl">بوابة التجار</h1>
            <p className="text-xs sm:text-sm text-ocean-700/70 dark:text-white/60 font-medium">
              Port Said Hub — دخول التجار لمتابعة عروضهم وخصوماتهم
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1">الإيميل</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-ocean-700/40 dark:text-white/30" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  className="w-full rounded-2xl border border-sand-200 dark:border-[#1d2d3e] bg-white dark:bg-[#0c1622] pr-9 pl-3 py-2.5 text-sm font-bold outline-none focus:border-teal2-500 text-left"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">كلمة السر</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-ocean-700/40 dark:text-white/30" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="كلمة السر اللي ادّهالك المسؤول"
                  className="w-full rounded-2xl border border-sand-200 dark:border-[#1d2d3e] bg-white dark:bg-[#0c1622] pr-9 pl-3 py-2.5 text-sm font-bold outline-none focus:border-teal2-500"
                  required
                />
              </div>
            </div>

            {error && (
              <p className="rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-3 py-2.5 text-xs font-bold text-red-700 dark:text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 text-[#3d2a06] text-sm font-black px-4 py-3 shadow-md hover:brightness-110 transition active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}
            </button>
          </form>

          <p className="text-center text-[11px] text-ocean-700/50 dark:text-white/40 font-medium">
            حسابك بيتعمل من المسؤول بس — لو معندكش حساب، كلّم إدارة Port Said Hub.
          </p>
        </div>
      </div>
    </div>
  );
}
