'use client';

import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, MessageCircle, SkipForward, CheckCircle2 } from 'lucide-react';
import { openWhatsApp } from '@/lib/whatsapp';

export interface UnpaidQueueItem {
  key: string;
  name: string;
  phone: string;
  dueLabel: string;
  message: string;
}

interface UnpaidQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupName: string;
  month: number;
  items: UnpaidQueueItem[];
}

export default function UnpaidQueueModal({
  isOpen,
  onClose,
  groupName,
  month,
  items,
}: UnpaidQueueModalProps) {
  const [index, setIndex] = useState(0);
  const [sentKeys, setSentKeys] = useState<string[]>([]);
  const [draftText, setDraftText] = useState('');

  const current = items[index];

  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setSentKeys([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (current) {
      setDraftText(current.message);
    }
  }, [current]);

  if (!isOpen) return null;

  const advance = () => {
    if (index + 1 < items.length) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  const sendCurrentAndNext = () => {
    if (!current || !current.phone) return;
    openWhatsApp(current.phone, draftText);
    setSentKeys((prev) => (prev.includes(current.key) ? prev : [...prev, current.key]));
    advance();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="relative w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl border border-[#ECEEF2] space-y-4"
        >
          <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3EC] px-2.5 py-0.5 text-[10px] font-extrabold text-[#FF5200]">
                {groupName} · M{month}
              </span>
              <h3 className="text-base sm:text-lg font-extrabold text-[#181A20] mt-1">
                WhatsApp Reminder Queue
              </h3>
              <p className="text-xs text-[#686B78] font-semibold">
                {items.length === 0
                  ? 'Everyone is paid!'
                  : `${Math.min(index + 1, items.length)} of ${items.length} unpaid · ${sentKeys.length} sent`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {items.length === 0 || !current ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 size={24} />
              </div>
              <p className="text-sm font-extrabold text-[#181A20]">Queue Complete</p>
              <p className="text-xs text-[#686B78]">No remaining unpaid members with mobile numbers.</p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#181A20] truncate">{current.name}</p>
                  <p className="text-xs text-[#686B78] font-semibold">{current.phone || 'No mobile'}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#FFF3EC] text-[#FF5200] text-xs font-extrabold shrink-0">
                  {current.dueLabel}
                </span>
              </div>

              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={6}
                className="w-full rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] p-3.5 text-xs sm:text-sm text-[#181A20] leading-relaxed outline-none focus:bg-white focus:border-[#FF5200] resize-none"
              />

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={advance}
                  className="h-11 px-4 rounded-2xl border border-[#ECEEF2] text-[#686B78] hover:bg-[#F4F5F7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SkipForward size={14} />
                  Skip
                </button>
                <button
                  type="button"
                  disabled={!current.phone}
                  onClick={sendCurrentAndNext}
                  className="flex-1 h-11 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle size={16} />
                  {index + 1 < items.length ? 'Send & Next' : 'Send & Finish'}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

