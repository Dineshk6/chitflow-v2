'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, Copy, Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallAppButtonProps {
  className?: string;
  label?: string;
}

const emptySubscribe = () => () => {};
const getIsStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true);
const getIsIos = () =>
  typeof window !== 'undefined' &&
  /iPad|iPhone|iPod/.test(window.navigator.userAgent) &&
  !('MSStream' in window);

export default function InstallAppButton({
  className,
  label = 'Download App',
}: InstallAppButtonProps) {
  const isStandalone = useSyncExternalStore(emptySubscribe, getIsStandalone, () => false);
  const isIosBrowser = useSyncExternalStore(emptySubscribe, getIsIos, () => false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isStandalone || installedNow) {
    return null;
  }

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuide(true);
  };

  const copyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      toast.success('App link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy link');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 min-h-9 px-3.5 py-2 rounded-full border border-[#FFD9C4] bg-[#FFF3EC] text-[#FF5200] hover:bg-[#FFE6D6] text-xs font-extrabold transition-colors cursor-pointer shrink-0',
          className
        )}
      >
        <Download size={13} />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-[#ECEEF2] space-y-4">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
                  <Smartphone size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#181A20]">Install ChitFlow App</h3>
                  <p className="text-xs text-[#686B78] mt-0.5">Add ChitFlow to your home screen</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            {isIosBrowser ? (
              <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-4 space-y-2 text-xs text-[#181A20] font-semibold">
                <p className="flex items-center gap-2">
                  1. Tap <Share size={14} className="text-[#FF5200] inline shrink-0" /> <strong>Share</strong> in Safari.
                </p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-4 space-y-2 text-xs text-[#181A20] font-semibold">
                <p className="flex items-center gap-2">
                  1. Tap <MoreVertical size={14} className="text-[#FF5200] inline shrink-0" /> browser menu (or address bar install icon).
                </p>
                <p>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                <p className="text-[11px] text-[#686B78] font-normal pt-1">
                  If you opened this inside WhatsApp, copy the link and open it in Chrome or Safari first.
                </p>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={copyAppUrl}
                className="w-full sm:w-auto min-h-11 px-4 py-3 rounded-2xl border border-[#E2E5EC] text-[#181A20] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full sm:flex-1 min-h-11 px-5 py-3 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

