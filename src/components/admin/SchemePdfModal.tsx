'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Download, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  downloadSchemeSchedulePdf,
  toSchemeDateInputValue,
  type SchemePdfAgent,
  type SchemePdfGroup,
} from '@/lib/schemePdf';

type SchemePdfModalProps = {
  group: SchemePdfGroup | null;
  agent?: SchemePdfAgent;
  onClose: () => void;
};

export default function SchemePdfModal({ group, agent, onClose }: SchemePdfModalProps) {
  const [startDate, setStartDate] = useState('');

  useEffect(() => {
    if (group) setStartDate(toSchemeDateInputValue(group.startDate));
  }, [group]);

  const download = () => {
    if (!group) return;
    if (!startDate) {
      toast.error('Choose a start date');
      return;
    }
    try {
      downloadSchemeSchedulePdf(group, agent, { startDate });
      toast.success('Scheme PDF downloaded');
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate scheme PDF');
    }
  };

  return (
    <AnimatePresence>
      {group && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
          <motion.button
            type="button"
            aria-label="Close"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="scheme-pdf-title"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />

            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h3 id="scheme-pdf-title" className="text-lg font-extrabold text-[#181A20]">
                  Download Scheme PDF
                </h3>
                <p className="text-sm text-[#686B78] mt-0.5 truncate font-semibold">{group.name}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <label className="block text-xs font-bold text-[#181A20] mb-1.5">
              Start date
            </label>
            <div className="relative">
              <Calendar size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FF5200] pointer-events-none" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-12 pl-10 pr-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-bold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15"
              />
            </div>
            <p className="text-xs text-[#686B78] mt-2">
              Month dates in the PDF schedule start from this day.
            </p>

            <div className="mt-5 flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-11 px-5 py-3 rounded-2xl border border-[#E2E5EC] font-bold text-[#686B78] hover:bg-[#F4F5F7] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={download}
                className="w-full sm:flex-1 min-h-11 px-5 py-3 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold flex items-center justify-center gap-2 text-xs shadow-sm shadow-[#FF5200]/20 cursor-pointer"
              >
                <Download size={16} />
                Download PDF
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
