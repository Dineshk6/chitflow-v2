'use client';

import React, { useState } from 'react';
import { Check, Copy, MessageCircle, Share2, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface ShareAppButtonProps {
  className?: string;
  label?: string;
  compact?: boolean;
}

export default function ShareAppButton({
  className,
  label = 'Share App',
  compact = false,
}: ShareAppButtonProps) {
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const getSharePayload = () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    const text = `Check your chit passbook, monthly dues, and live auctions on ChitFlow. Open this link and tap "Install App" to add it to your home screen:`;
    return { url, text, fullText: `${text} ${url}` };
  };

  const handleShare = async () => {
    const { url, text } = getSharePayload();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'ChitFlow App',
          text,
          url,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    setShowModal(true);
  };

  const copyLink = async () => {
    const { url } = getSharePayload();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('App link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const shareWhatsApp = () => {
    const { fullText } = getSharePayload();
    window.open(`https://wa.me/?text=${encodeURIComponent(fullText)}`, '_blank');
    setShowModal(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleShare}
        title={label}
        aria-label={label}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-full border border-[#ECEEF2] bg-white text-[#181A20] hover:bg-[#F8F9FB] hover:border-[#FFD9C4] text-xs font-extrabold transition-colors cursor-pointer shrink-0',
          compact ? 'w-9 h-9 p-0' : 'min-h-9 px-3.5 py-2',
          className
        )}
      >
        <Share2 size={14} className="text-[#FF5200]" />
        {!compact && <span>{label}</span>}
      </button>

      {showModal && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-[#ECEEF2] space-y-4">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-[#181A20]">Share ChitFlow App</h3>
                <p className="text-xs text-[#686B78] mt-0.5">
                  Send the link so members or agents can open &amp; install the app
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-[#181A20] truncate">
                {typeof window !== 'undefined' ? window.location.origin : ''}
              </span>
              <button
                type="button"
                onClick={copyLink}
                className="h-8 px-3 rounded-xl bg-white border border-[#E2E5EC] text-[#181A20] text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-full sm:w-auto min-h-11 px-5 py-3 rounded-2xl border border-[#E2E5EC] text-[#686B78] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={shareWhatsApp}
                className="w-full sm:flex-1 min-h-11 px-5 py-3 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle size={16} />
                Share on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

