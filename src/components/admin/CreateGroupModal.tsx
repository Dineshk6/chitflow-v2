'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, TrendingUp, PenLine } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  generateChitSchedule,
  suggestVariation2StartBid,
  suggestVariation2MonthlyContribution,
  emptyManualSchedule,
  resizeManualSchedule,
  type ManualScheduleEntry,
} from '@/lib/chitCalculations';

type CalcType = 'VARIATION_1' | 'VARIATION_2' | 'MANUAL';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  isSubmitting: boolean;
  group?: any;
}

function normalizeManualSchedule(raw: unknown, duration: number): ManualScheduleEntry[] {
  if (!Array.isArray(raw) || raw.length === 0) return emptyManualSchedule(duration);
  const mapped: ManualScheduleEntry[] = raw.map((row: any, i: number) => ({
    month: Number(row?.month) || i + 1,
    regularPay: row?.regularPay === '' || row?.regularPay === null || row?.regularPay === undefined
      ? ''
      : Number(row.regularPay) || 0,
    liftedPay: row?.liftedPay === '' || row?.liftedPay === null || row?.liftedPay === undefined
      ? ''
      : Number(row.liftedPay) || 0,
    bidAmount: row?.bidAmount === '' || row?.bidAmount === null || row?.bidAmount === undefined
      ? ''
      : Number(row.bidAmount) || 0,
  }));
  return resizeManualSchedule(mapped, duration);
}

export default function CreateGroupModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  group,
}: CreateGroupModalProps) {
  const [calculationType, setCalculationType] = useState<CalcType>('MANUAL');
  const [name, setName] = useState('');
  const [totalValue, setTotalValue] = useState<number | ''>('');
  const [membersLimit, setMembersLimit] = useState<number | ''>('');
  const [durationMonths, setDurationMonths] = useState<number | ''>('');
  const [monthlyContribution, setMonthlyContribution] = useState<number | ''>('');
  const [liftedContribution, setLiftedContribution] = useState<number | ''>('');
  const [startBid, setStartBid] = useState<number | ''>('');
  const [commissionPct, setCommissionPct] = useState<number | ''>('');
  const [dueDay, setDueDay] = useState<number | ''>('');
  const [manualSchedule, setManualSchedule] = useState<ManualScheduleEntry[]>(emptyManualSchedule(1));
  const [activeTab, setActiveTab] = useState<'details' | 'schedule'>('details');
  const [mounted, setMounted] = useState(false);
  const justOpenedRef = useRef(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const parseNum = (val: string, min = 0): number | '' =>
    val === '' ? '' : Math.max(min, Number(val));

  const tVal = Number(totalValue) || 0;
  const dVal = Number(durationMonths) || 1;
  const cPct = Number(commissionPct) || 0;
  const mContrib = Number(monthlyContribution) || 0;

  const suggestedVar1Monthly = Math.round(tVal / dVal);
  const suggestedVar1Lifted = mContrib + Math.round(tVal / 100);
  const suggestedVar2Monthly = suggestVariation2MonthlyContribution(tVal, dVal, Number(startBid) || 0, cPct);
  const suggestedVar2StartBid = suggestVariation2StartBid(tVal, dVal, mContrib, cPct);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      justOpenedRef.current = true;
      if (group) {
        const duration = group.duration || group.membersLimit || 1;
        setCalculationType(group.calculationType || 'VARIATION_1');
        setName(group.name || '');
        setTotalValue(group.totalAmount || group.totalValue || '');
        setMembersLimit(group.membersLimit || '');
        setDurationMonths(duration);
        setMonthlyContribution(group.monthlyContribution || '');
        setLiftedContribution(group.liftedContribution || '');
        setStartBid(group.startBid || '');
        setCommissionPct(group.commissionPct !== undefined ? group.commissionPct : 5.0);
        setDueDay(group.dueDay !== undefined && group.dueDay !== null ? group.dueDay : '');
        setManualSchedule(normalizeManualSchedule(group.manualSchedule, duration));
        setActiveTab(group.calculationType === 'MANUAL' ? 'schedule' : 'details');
      } else {
        setCalculationType('MANUAL');
        setName('');
        setTotalValue('');
        setMembersLimit('');
        setDurationMonths('');
        setMonthlyContribution('');
        setLiftedContribution('');
        setStartBid('');
        setCommissionPct('');
        setDueDay('');
        setManualSchedule(emptyManualSchedule(1));
        setActiveTab('details');
      }
    }
  }, [isOpen, group]);

  useEffect(() => {
    if (!isOpen) return;
    if (justOpenedRef.current) {
      justOpenedRef.current = false;
      return;
    }
    if (!totalValue || !durationMonths) return;
    if (calculationType === 'MANUAL') return;

    const t = Number(totalValue);
    const d = Number(durationMonths);
    const c = Number(commissionPct) || 0;

    if (calculationType === 'VARIATION_1') {
      const regular = Math.round(t / d);
      setMonthlyContribution(regular);
      setLiftedContribution(regular + Math.round(t / 100));
    } else if (calculationType === 'VARIATION_2') {
      const C = Math.round((t * 0.81) / d);
      setMonthlyContribution(C);
      setStartBid(suggestVariation2StartBid(t, d, C, c));
    }
  }, [calculationType, totalValue, durationMonths, commissionPct, isOpen]);

  useEffect(() => {
    if (!isOpen || calculationType !== 'MANUAL') return;
    const months = Number(durationMonths) || Number(membersLimit) || 1;
    setManualSchedule((prev) => resizeManualSchedule(prev, months));
  }, [durationMonths, membersLimit, calculationType, isOpen]);

  const handleMonthlyContributionChange = (val: number | '') => {
    setMonthlyContribution(val);
    if (calculationType === 'VARIATION_2' && val !== '') {
      setStartBid(suggestVariation2StartBid(tVal, dVal, Number(val), cPct));
    }
  };

  const handleStartBidChange = (val: number | '') => {
    setStartBid(val);
    if (calculationType === 'VARIATION_2' && val !== '') {
      setMonthlyContribution(
        suggestVariation2MonthlyContribution(tVal, dVal, Number(val), cPct)
      );
    }
  };

  const updateManualRow = (
    index: number,
    field: keyof Omit<ManualScheduleEntry, 'month'>,
    value: number | ''
  ) => {
    setManualSchedule((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const scheduleData = generateChitSchedule({
    calculationType,
    totalAmount: tVal,
    duration: dVal,
    monthlyContribution: mContrib,
    liftedContribution:
      calculationType === 'VARIATION_1' || calculationType === 'MANUAL'
        ? Number(liftedContribution) || 0
        : null,
    startBid: calculationType === 'VARIATION_2' ? Number(startBid) || 0 : null,
    startDate: null,
    commissionPct: calculationType === 'MANUAL' ? 0 : cPct,
    manualSchedule: calculationType === 'MANUAL' ? manualSchedule : null,
  });

  const fieldLabel = 'text-[11px] font-bold text-[#686B78] block';
  const fieldInput =
    'w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 text-sm font-semibold text-[#181A20] transition-all';
  const cellInput =
    'w-full h-9 px-2.5 rounded-xl border border-[#E2E5EC] bg-white focus:border-[#FF5200] focus:outline-none focus:ring-2 focus:ring-[#FF5200]/15 text-xs font-semibold tabular-nums text-[#181A20]';

  const handleCalcTypeChange = (type: CalcType) => {
    setCalculationType(type);
    if (type === 'MANUAL') {
      const months = Number(durationMonths) || Number(membersLimit) || 1;
      setManualSchedule((prev) =>
        prev.length === months ? prev : resizeManualSchedule(prev, months)
      );
      setActiveTab('details');
    }
  };

  const canOpenPrizeSchedule =
    calculationType !== 'MANUAL' ||
    (
      !!name.trim() &&
      Number(totalValue) > 0 &&
      Number(membersLimit) > 0 &&
      Number(durationMonths) > 0 &&
      Number(monthlyContribution) > 0 &&
      Number(liftedContribution) > 0
    );

  const isManualScheduleComplete =
    calculationType !== 'MANUAL' ||
    (
      canOpenPrizeSchedule &&
      manualSchedule.every(
        (r) =>
          r.bidAmount !== '' &&
          r.bidAmount !== null &&
          r.bidAmount !== undefined &&
          Number(r.bidAmount) > 0
      )
    );

  const canShowAgentCommission =
    calculationType === 'MANUAL'
      ? isManualScheduleComplete
      : (
          !!name.trim() &&
          Number(totalValue) > 0 &&
          Number(membersLimit) > 0 &&
          Number(durationMonths) > 0 &&
          Number(monthlyContribution) > 0 &&
          (calculationType === 'VARIATION_1'
            ? Number(liftedContribution) > 0
            : Number(startBid) > 0) &&
          Number(commissionPct) >= 0
        );

  const goToPrizeSchedule = () => {
    if (!canOpenPrizeSchedule) return;
    setActiveTab('schedule');
  };

  useEffect(() => {
    if (!isOpen || calculationType !== 'MANUAL') return;
    if (activeTab === 'schedule' && !canOpenPrizeSchedule) {
      setActiveTab('details');
    }
  }, [isOpen, calculationType, activeTab, canOpenPrizeSchedule]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 flex items-end sm:items-center justify-center sm:p-4" style={{ zIndex: 9999 }}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            className={cn(
              'relative w-full bg-white rounded-t-[28px] sm:rounded-[28px] p-4 sm:p-5 shadow-2xl border border-slate-200 z-10 flex flex-col overflow-hidden',
              calculationType === 'MANUAL' ? 'sm:max-w-lg' : 'sm:max-w-md'
            )}
            style={{ maxHeight: '88dvh' }}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden shrink-0" />

            <div className="flex items-center justify-between gap-2.5 mb-3.5 shrink-0">
              <div className="flex p-1 bg-[#F4F5F7] rounded-2xl flex-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('details')}
                  className={cn(
                    'flex-1 h-9 text-xs font-extrabold rounded-xl transition-all cursor-pointer',
                    activeTab === 'details' ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]'
                  )}
                >
                  Group Details
                </button>
                <button
                  type="button"
                  onClick={goToPrizeSchedule}
                  disabled={calculationType === 'MANUAL' && !canOpenPrizeSchedule}
                  title={
                    calculationType === 'MANUAL' && !canOpenPrizeSchedule
                      ? 'Fill all group details first'
                      : undefined
                  }
                  className={cn(
                    'flex-1 h-9 text-xs font-extrabold rounded-xl transition-all cursor-pointer',
                    activeTab === 'schedule' ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]',
                    calculationType === 'MANUAL' && !canOpenPrizeSchedule && 'opacity-40 cursor-not-allowed'
                  )}
                >
                  {calculationType === 'MANUAL' ? 'Prize Schedule' : 'Schedule Preview'}
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 flex flex-col min-h-0">
              {activeTab === 'details' ? (
                <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
                  <div className="flex-1 overflow-y-auto pr-1 pb-2 space-y-3.5">
                    <input type="hidden" name="calculationType" value={calculationType} />
                    <input
                      type="hidden"
                      name="manualSchedule"
                      value={JSON.stringify(
                        manualSchedule.map((r) => ({
                          month: r.month,
                          regularPay: Number(monthlyContribution) || 0,
                          liftedPay: Number(liftedContribution) || 0,
                          bidAmount: r.bidAmount === '' ? 0 : Number(r.bidAmount),
                        }))
                      )}
                    />

                    <div className="space-y-1.5">
                      <label className={fieldLabel}>Calculation Model</label>
                      <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F5F7] rounded-2xl">
                        <button
                          type="button"
                          onClick={() => handleCalcTypeChange('VARIATION_1')}
                          className={cn(
                            'h-9 text-xs font-extrabold rounded-xl transition-all cursor-pointer',
                            calculationType === 'VARIATION_1' ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]'
                          )}
                        >
                          Return Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCalcTypeChange('VARIATION_2')}
                          className={cn(
                            'h-9 text-xs font-extrabold rounded-xl transition-all cursor-pointer',
                            calculationType === 'VARIATION_2' ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]'
                          )}
                        >
                          Fixed Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCalcTypeChange('MANUAL')}
                          className={cn(
                            'h-9 text-xs font-extrabold rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer',
                            calculationType === 'MANUAL' ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]'
                          )}
                        >
                          <PenLine size={12} />
                          Custom
                        </button>
                      </div>
                    </div>

                    {calculationType === 'MANUAL' ? (
                      <div className="rounded-2xl bg-[#FFF8F4] border border-[#FFD9C4] px-3.5 py-2.5 text-xs text-[#181A20] font-medium leading-relaxed space-y-0.5">
                        <p className="font-extrabold text-[#FF5200]">How Custom works</p>
                        <p>1. Fill all details below (name, value, members, pays).</p>
                        <p>2. Open Prize Schedule to enter the prize per month.</p>
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-[#FFF8F4] border border-[#FFD9C4] px-3.5 py-2 text-[11px] text-[#D94300] font-bold">
                        Dues are generated dynamically. Check Schedule Preview before saving.
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className={fieldLabel}>Group Name</label>
                      <input
                        required
                        name="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Gold Tier Series B"
                        className={fieldInput}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1.5">
                        <label className={fieldLabel}>Total Value (₹)</label>
                        <input
                          required
                          type="number"
                          name="totalValue"
                          value={totalValue}
                          onChange={(e) => setTotalValue(parseNum(e.target.value))}
                          placeholder="100000"
                          className={fieldInput}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className={fieldLabel}>Members Limit</label>
                        <input
                          required
                          type="number"
                          name="membersLimit"
                          value={membersLimit}
                          onChange={(e) => {
                            const val = parseNum(e.target.value, 1);
                            setMembersLimit(val);
                            setDurationMonths(val);
                          }}
                          placeholder="20"
                          className={fieldInput}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className={fieldLabel}>Monthly Due Day (Optional, 1–28)</label>
                      <input
                        type="number"
                        name="dueDay"
                        min={1}
                        max={28}
                        value={dueDay}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setDueDay('');
                            return;
                          }
                          const parsed = parseInt(raw, 10);
                          if (!isNaN(parsed)) {
                            setDueDay(Math.max(1, Math.min(28, parsed)));
                          }
                        }}
                        placeholder="e.g. 5 (5th of every month)"
                        className={fieldInput}
                      />
                    </div>
                    <div className={cn('grid gap-2.5', calculationType === 'MANUAL' ? 'grid-cols-1' : 'grid-cols-2')}>
                      <div className="space-y-1.5">
                        <label className={fieldLabel}>Duration (Months)</label>
                        <input
                          required
                          type="number"
                          name="durationMonths"
                          value={durationMonths}
                          onChange={(e) => setDurationMonths(parseNum(e.target.value, 1))}
                          placeholder="20"
                          className={fieldInput}
                        />
                      </div>
                      {calculationType !== 'MANUAL' && (
                        <div className="space-y-1.5">
                          <label className={fieldLabel}>Commission %</label>
                          <input
                            required
                            type="number"
                            step="0.1"
                            name="commissionPct"
                            value={commissionPct}
                            onChange={(e) => setCommissionPct(parseNum(e.target.value))}
                            className={fieldInput}
                          />
                        </div>
                      )}
                    </div>

                    {calculationType === 'MANUAL' && (
                      <>
                        <input type="hidden" name="commissionPct" value={0} />
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className={fieldLabel}>Monthly Pay</label>
                            <input
                              required
                              type="number"
                              name="monthlyContribution"
                              value={monthlyContribution}
                              onChange={(e) => setMonthlyContribution(parseNum(e.target.value))}
                              placeholder="Before lift"
                              className={fieldInput}
                            />
                            <p className="text-[10px] text-[#686B78] pl-1">Regular installment</p>
                          </div>
                          <div className="space-y-1">
                            <label className={fieldLabel}>After Lift Pay</label>
                            <input
                              required
                              type="number"
                              name="liftedContribution"
                              value={liftedContribution}
                              onChange={(e) => setLiftedContribution(parseNum(e.target.value))}
                              placeholder="After winning"
                              className={fieldInput}
                            />
                            <p className="text-[10px] text-[#686B78] pl-1">After member lifts</p>
                          </div>
                        </div>
                      </>
                    )}

                    {calculationType === 'VARIATION_1' && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className={fieldLabel}>Regular Pay</label>
                          <input
                            required
                            type="number"
                            name="monthlyContribution"
                            value={monthlyContribution}
                            onChange={(e) => setMonthlyContribution(parseNum(e.target.value))}
                            className={fieldInput}
                          />
                          <button
                            type="button"
                            onClick={() => setMonthlyContribution(suggestedVar1Monthly)}
                            className="text-[11px] text-[#FF5200] font-bold hover:underline block pl-1"
                          >
                            Use ₹{suggestedVar1Monthly.toLocaleString('en-IN')}
                          </button>
                        </div>
                        <div className="space-y-1">
                          <label className={fieldLabel}>Lifted Pay</label>
                          <input
                            required
                            type="number"
                            name="liftedContribution"
                            value={liftedContribution}
                            onChange={(e) => setLiftedContribution(parseNum(e.target.value))}
                            className={fieldInput}
                          />
                          <button
                            type="button"
                            onClick={() => setLiftedContribution(suggestedVar1Lifted)}
                            className="text-[11px] text-[#FF5200] font-bold hover:underline block pl-1"
                          >
                            Use ₹{suggestedVar1Lifted.toLocaleString('en-IN')}
                          </button>
                        </div>
                      </div>
                    )}

                    {calculationType === 'VARIATION_2' && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className={fieldLabel}>Fixed Pay</label>
                          <input
                            required
                            type="number"
                            name="monthlyContribution"
                            value={monthlyContribution}
                            onChange={(e) => handleMonthlyContributionChange(parseNum(e.target.value))}
                            className={fieldInput}
                          />
                          <button
                            type="button"
                            onClick={() => handleMonthlyContributionChange(suggestedVar2Monthly)}
                            className="text-[11px] text-[#FF5200] font-bold hover:underline block pl-1"
                          >
                            Use ₹{suggestedVar2Monthly.toLocaleString('en-IN')}
                          </button>
                        </div>
                        <div className="space-y-1">
                          <label className={fieldLabel}>Starting Bid</label>
                          <input
                            required
                            type="number"
                            name="startBid"
                            value={startBid}
                            onChange={(e) => handleStartBidChange(parseNum(e.target.value))}
                            className={fieldInput}
                          />
                          <button
                            type="button"
                            onClick={() => handleStartBidChange(suggestedVar2StartBid)}
                            className="text-[11px] text-[#FF5200] font-bold hover:underline block pl-1"
                          >
                            Use ₹{suggestedVar2StartBid.toLocaleString('en-IN')}
                          </button>
                        </div>
                      </div>
                    )}

                    {calculationType === 'MANUAL' && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={goToPrizeSchedule}
                          disabled={!canOpenPrizeSchedule}
                          className={cn(
                            'w-full h-11 rounded-2xl border text-xs font-extrabold transition-colors',
                            canOpenPrizeSchedule
                              ? 'border-dashed border-[#FF5200]/50 bg-[#FFF3EC] text-[#FF5200] hover:bg-[#FFE6D6] cursor-pointer'
                              : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                          )}
                        >
                          {canOpenPrizeSchedule
                            ? `Enter prize for ${dVal} months →`
                            : 'Fill all fields above to enter prizes'}
                        </button>
                      </div>
                    )}

                    {canShowAgentCommission && (
                      <div className="bg-[#181A20] text-white rounded-2xl p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                              <TrendingUp size={11} /> Total Agent Commission
                            </span>
                            <p className="text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                              ₹{scheduleData.agentEarnings.toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              {scheduleData.agentEarningsPct}% yield
                            </span>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              Collected ₹{scheduleData.totalCollected.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex gap-2.5 bg-white mt-auto z-10">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] transition-all text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    {calculationType === 'MANUAL' && !isManualScheduleComplete ? (
                      <button
                        type="button"
                        onClick={goToPrizeSchedule}
                        disabled={!canOpenPrizeSchedule}
                        className="flex-[2] h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold transition-all flex items-center justify-center gap-2 text-xs shadow-md shadow-[#FF5200]/20 disabled:opacity-60 cursor-pointer"
                      >
                        Enter Prizes
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="flex-[2] h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold transition-all flex items-center justify-center gap-2 text-xs shadow-md shadow-[#FF5200]/20 disabled:opacity-60 cursor-pointer"
                      >
                        {isSubmitting ? (group ? 'Updating...' : 'Creating...') : (group ? 'Update Group' : 'Create Group')}
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="flex flex-col flex-1 min-h-0">
                  <div className="flex-1 overflow-y-auto pr-1 space-y-3 pb-2">
                    {canShowAgentCommission ? (
                      <div className="bg-[#181A20] text-white rounded-2xl p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                              <TrendingUp size={11} /> Total Agent Commission
                            </span>
                            <p className="text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                              ₹{scheduleData.agentEarnings.toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              {scheduleData.agentEarningsPct}% yield
                            </span>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              Collected ₹{scheduleData.totalCollected.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : calculationType === 'MANUAL' ? (
                      <div className="rounded-2xl border border-dashed border-[#E2E5EC] bg-[#F8F9FB] px-3.5 py-3 text-xs text-[#686B78] font-semibold">
                        Enter a prize for every month to preview total agent commission.
                      </div>
                    ) : null}

                    {calculationType === 'MANUAL' ? (
                      <div className="rounded-2xl border border-[#ECEEF2] overflow-hidden bg-white shadow-xs">
                        <div className="px-3.5 py-2.5 bg-[#F8F9FB] border-b border-[#ECEEF2] flex items-center justify-between">
                          <div>
                            <p className="text-xs font-extrabold text-[#181A20]">Prize per month</p>
                            <p className="text-[11px] text-[#686B78] font-medium">
                              Monthly ₹{(Number(monthlyContribution) || 0).toLocaleString('en-IN')} · After lift ₹{(Number(liftedContribution) || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab('details')}
                            className="text-xs font-bold text-[#FF5200] hover:underline cursor-pointer"
                          >
                            Edit details
                          </button>
                        </div>
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-slate-100 bg-[#F8F9FB]">
                              <th className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#686B78] w-14">Mo</th>
                              <th className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#686B78] w-32">Prize (₹)</th>
                              <th className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#686B78]">Increase (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {manualSchedule.map((row, index) => {
                              const prevVal = index > 0 ? manualSchedule[index - 1].bidAmount : '';
                              const currVal = row.bidAmount;
                              const diffValue = prevVal === '' || currVal === '' ? '' : Number(currVal) - Number(prevVal);

                              return (
                                <tr key={row.month} className="hover:bg-slate-50/80">
                                  <td className="px-3 py-2 text-xs font-extrabold text-[#181A20]">M{row.month}</td>
                                  <td className="px-3 py-1.5">
                                    <input
                                      type="number"
                                      min={0}
                                      placeholder="Prize"
                                      value={row.bidAmount}
                                      onChange={(e) =>
                                        updateManualRow(index, 'bidAmount', parseNum(e.target.value))
                                      }
                                      className={cellInput}
                                    />
                                  </td>
                                  <td className="px-3 py-1.5">
                                    {index === 0 ? (
                                      <span className="text-xs text-slate-400 font-semibold pl-2">—</span>
                                    ) : (
                                      <input
                                        type="number"
                                        placeholder="Increase"
                                        value={diffValue}
                                        onChange={(e) => {
                                          const val = parseNum(e.target.value);
                                          const prevBid = manualSchedule[index - 1].bidAmount;
                                          if (prevBid !== '') {
                                            const newBid = val === '' ? '' : Number(prevBid) + Number(val);
                                            updateManualRow(index, 'bidAmount', newBid);
                                          }
                                        }}
                                        className={cellInput}
                                      />
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-slate-100 bg-[#F8F9FB]">
                              <th className="px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#686B78]">Mo</th>
                              <th className="px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#686B78]">Pay</th>
                              <th className="px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#686B78] text-right">Prize</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {scheduleData.rows.map((row) => (
                              <tr key={row.month} className="hover:bg-[#F8F9FB] transition-colors">
                                <td className="px-3.5 py-2.5 font-extrabold text-[#181A20]">M{row.month}</td>
                                <td className="px-3.5 py-2.5 text-[#686B78] tabular-nums">
                                  {calculationType === 'VARIATION_1' ? (
                                    <span className="flex flex-col">
                                      <span>Reg ₹{row.monthlyPaymentValueRegular.toLocaleString('en-IN')}</span>
                                      <span className="text-emerald-700 font-bold">
                                        Lift ₹{row.monthlyPaymentValueLifted.toLocaleString('en-IN')}
                                      </span>
                                    </span>
                                  ) : (
                                    <span>₹{row.monthlyPaymentValueRegular.toLocaleString('en-IN')}</span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2.5 text-right font-extrabold text-[#181A20] tabular-nums">
                                  ₹{row.bidAmount.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {calculationType === 'MANUAL' && (
                    <form onSubmit={onSubmit} className="pt-3 border-t border-slate-100 flex gap-2.5 bg-white mt-auto z-10">
                      <input type="hidden" name="calculationType" value={calculationType} />
                      <input type="hidden" name="name" value={name} />
                      <input type="hidden" name="totalValue" value={totalValue} />
                      <input type="hidden" name="membersLimit" value={membersLimit} />
                      <input type="hidden" name="durationMonths" value={durationMonths} />
                      <input type="hidden" name="commissionPct" value={0} />
                      <input type="hidden" name="monthlyContribution" value={monthlyContribution || 0} />
                      <input type="hidden" name="dueDay" value={dueDay} />
                      <input type="hidden" name="liftedContribution" value={liftedContribution || 0} />
                      <input
                        type="hidden"
                        name="manualSchedule"
                        value={JSON.stringify(
                          manualSchedule.map((r) => ({
                            month: r.month,
                            regularPay: Number(monthlyContribution) || 0,
                            liftedPay: Number(liftedContribution) || 0,
                            bidAmount: r.bidAmount === '' ? 0 : Number(r.bidAmount),
                          }))
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setActiveTab('details')}
                        className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] transition-all text-xs cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting || !isManualScheduleComplete}
                        className="flex-[2] h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold transition-all text-xs shadow-md shadow-[#FF5200]/20 disabled:opacity-60 cursor-pointer"
                      >
                        {isSubmitting ? (group ? 'Updating...' : 'Creating...') : (group ? 'Update Group' : 'Create Group')}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
