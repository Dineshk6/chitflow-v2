'use client';

import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn, formatCurrency } from '@/lib/utils';

interface ChitMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupName: string;
  duration: number;
  members: any[];
  onSelectMonth?: (month: number) => void;
}

export default function ChitMatrixModal({
  isOpen,
  onClose,
  groupName,
  duration,
  members,
  onSelectMonth,
}: ChitMatrixModalProps) {
  if (!isOpen) return null;

  const months = Array.from({ length: duration || 1 }, (_, i) => i + 1);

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
          className="relative w-full sm:max-w-5xl bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-[#ECEEF2] max-h-[88dvh] flex flex-col overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between gap-3 shrink-0">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#181A20]">
                Full-Cycle Matrix · {groupName}
              </h3>
              <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] font-bold text-[#686B78]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Paid
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF5200]" /> Partial
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Winner 🏆
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200" /> Due / Unpaid
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-auto p-4">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#ECEEF2] bg-[#F8F9FB]">
                  <th className="sticky left-0 z-10 bg-[#F8F9FB] px-3 py-2.5 text-[11px] font-extrabold text-[#686B78] uppercase whitespace-nowrap">
                    Member ({members.length})
                  </th>
                  {months.map((m) => (
                    <th key={m} className="px-2 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectMonth) {
                            onSelectMonth(m);
                            onClose();
                          }
                        }}
                        className="text-[11px] font-extrabold text-[#686B78] hover:text-[#FF5200] cursor-pointer"
                      >
                        M{m}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member, idx) => {
                  const rowKey = member.membershipId || `${member.id}-${idx}`;
                  return (
                    <tr key={rowKey} className="hover:bg-[#F8F9FB]">
                      <td className="sticky left-0 z-10 bg-white px-3 py-2 text-xs font-extrabold text-[#181A20] whitespace-nowrap border-r border-slate-100">
                        {member.name}
                      </td>
                      {months.map((m) => {
                        const payment = member.payments?.find((p: any) => p.month === m);
                        const isPaid = payment?.status === 'PAID';
                        const paidAmt = payment?.paidAmount != null ? Number(payment.paidAmount) : 0;
                        const isPartial = !isPaid && paidAmt > 0;
                        const isWon = member.liftedMonths?.includes(m);

                        return (
                          <td key={m} className="px-1.5 py-2 text-center">
                            <span
                              title={
                                isWon
                                  ? `Winner M${m}`
                                  : isPaid
                                    ? `Paid ${formatCurrency(payment?.amount || 0)}`
                                    : isPartial
                                      ? `Partial: Paid ${formatCurrency(paidAmt)} of ${formatCurrency(payment?.amount || 0)}`
                                      : `M${m} Unpaid`
                              }
                              className={cn(
                                'inline-flex items-center justify-center w-7 h-7 rounded-lg text-[10px] font-extrabold',
                                isWon
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : isPaid
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : isPartial
                                      ? 'bg-[#FFF3EC] text-[#FF5200] border border-[#FFD9C4]'
                                      : 'bg-[#F4F5F7] text-slate-400'
                              )}
                            >
                              {isWon ? '🏆' : isPaid ? '✓' : isPartial ? 'P' : '·'}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

