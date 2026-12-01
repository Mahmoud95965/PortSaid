'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, Share, PlusSquare, MoreVertical } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const STORAGE_KEY = 'ps_pwa_dismissed_until';

export const PwaInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  // Ref mirror of deferredPrompt: lets the install tap wait for the native
  // prompt even if it arrives a moment after the banner was shown.
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const promptWaiterRef = useRef<((p: BeforeInstallPromptEvent | null) => void) | null>(null);

  // Wait up to `ms` for the browser to offer its native install prompt.
  const waitForNativePrompt = (ms: number) =>
    new Promise<BeforeInstallPromptEvent | null>((resolve) => {
      if (promptRef.current) return resolve(promptRef.current);
      promptWaiterRef.current = resolve;
      setTimeout(() => {
        if (promptWaiterRef.current === resolve) {
          promptWaiterRef.current = null;
          resolve(promptRef.current);
        }
      }, ms);
    });

  useEffect(() => {
    // 1. Register Service Worker
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => {
          // SW registered successfully
        })
        .catch((err) => {
          console.warn('Service Worker registration skipped/failed:', err);
        });
    }

    // 2. Check standalone mode (already installed)
    const isAppStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    setIsStandalone(isAppStandalone);
    if (isAppStandalone) return;

    // 3. Check dismissed timeout (dismiss for 48 hours if user closed it)
    try {
      const dismissedUntil = localStorage.getItem(STORAGE_KEY);
      if (dismissedUntil && Number(dismissedUntil) > Date.now()) {
        return;
      }
    } catch (e) {}

    // 4. Detect iOS (any browser — all iOS browsers install via the share menu)
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // 5. Capture the native install prompt when the browser offers it
    // (Chrome / Edge). Other browsers simply don't fire this event —
    // the banner still shows, and the button opens manual instructions.
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      promptRef.current = promptEvent;
      setDeferredPrompt(promptEvent);
      promptWaiterRef.current?.(promptEvent);
      promptWaiterRef.current = null;
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    const handleInstalled = () => setIsStandalone(true);
    window.addEventListener('appinstalled', handleInstalled);

    // 6. Show the banner to everyone (not installed, not snoozed) after 2s
    const timer = setTimeout(() => setShowPrompt(true), 2000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      clearTimeout(timer);
    };
  }, []);

  const handleInstallClick = async () => {
    let prompt = promptRef.current;
    // On Chrome/Edge the native prompt sometimes arrives just after load —
    // give it a moment before falling back to manual steps. iOS and Firefox
    // never offer a native prompt, so they go straight to the steps.
    if (!prompt) {
      const ua = window.navigator.userAgent.toLowerCase();
      const isChromium = !isIOS && (/chrome/.test(ua) || /edg/.test(ua));
      if (isChromium) prompt = await waitForNativePrompt(1500);
    }
    if (prompt) {
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice.outcome === 'accepted') {
          setShowPrompt(false);
        }
        promptRef.current = null;
        setDeferredPrompt(null);
      } catch (err) {
        console.warn('Install prompt error:', err);
      }
      return;
    }
    // No native prompt (iOS, Firefox, in-app browsers): the browser itself
    // forbids direct install, so show the manual "add to home screen" steps.
    setShowHelp((v) => !v);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    try {
      // Don't show again for 48 hours
      const nextTime = Date.now() + 48 * 60 * 60 * 1000;
      localStorage.setItem(STORAGE_KEY, String(nextTime));
    } catch (e) {}
  };

  if (!showPrompt || isStandalone) return null;

  return (
    <AnimatePresence>
      <motion.aside
        role="region"
        aria-label="إشعار تثبيت التطبيق"
        initial={{ opacity: 0, y: 50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 50, scale: 0.95 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="fixed bottom-4 sm:bottom-6 inset-x-3 sm:inset-x-auto sm:left-6 sm:max-w-sm z-50 hardware-accel"
        dir="rtl"
      >
        <div className="rounded-2xl bg-white/95 dark:bg-[#0c1624]/95 backdrop-blur-xl border border-sand-300 dark:border-[#22354c] shadow-2xl overflow-hidden">
          <div className="flex items-center gap-3 p-3.5">
            <img
              src="/assets/logo/icon-192.png"
              alt="Port Said Hub"
              className="w-11 h-11 rounded-xl shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="font-black text-sm text-ocean-900 dark:text-white leading-snug">
                ثبّت تطبيق Port Said Hub
              </p>
              <p className="text-xs text-ocean-700/70 dark:text-slate-300 leading-relaxed">
                تصفح أسرع، والوصول الفوري لدليل بورسعيد بدون متصفح.
              </p>
            </div>
            <button
              onClick={handleDismiss}
              type="button"
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white transition rounded-lg shrink-0"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3.5 pb-3.5">
            <button
              onClick={handleInstallClick}
              type="button"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ocean-700 hover:bg-ocean-800 text-white font-bold text-sm shadow-sm active:scale-[0.98] transition"
            >
              <Download className="w-4 h-4" />
              <span>{deferredPrompt ? 'تثبيت التطبيق الآن' : 'إضافة إلى الشاشة الرئيسية'}</span>
            </button>

            {showHelp && (
              <div className="mt-2.5 p-3 rounded-xl bg-sand-100/70 dark:bg-[#162738] text-xs leading-relaxed text-ocean-700 dark:text-slate-300 border border-sand-200 dark:border-[#22354c]">
                <p className="font-bold text-ocean-900 dark:text-white mb-1">جرّب الطريقة دي:</p>
                {isIOS ? (
                  <span>
                    اضغط زر <Share className="w-3.5 h-3.5 inline mx-0.5 text-blue-600" />{' '}
                    <strong className="text-ocean-900 dark:text-white">المشاركة</strong> أسفل المتصفح،
                    ثم اختر <strong className="text-ocean-900 dark:text-white">"إضافة إلى الشاشة الرئيسية"</strong>{' '}
                    <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-emerald-600" />.
                  </span>
                ) : (
                  <span>
                    اضغط قائمة المتصفح <MoreVertical className="w-3.5 h-3.5 inline mx-0.5" /> ثم
                    اختر <strong className="text-ocean-900 dark:text-white">"إضافة إلى الشاشة الرئيسية"</strong> أو{' '}
                    <strong className="text-ocean-900 dark:text-white">"تثبيت التطبيق"</strong>.
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
};
