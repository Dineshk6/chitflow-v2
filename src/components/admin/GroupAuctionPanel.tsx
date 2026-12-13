'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Dices,
  Gavel,
  IndianRupee,
  Loader2,
  Phone,
  Send,
  Trophy,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency, cn } from '@/lib/utils';
import { generateChitSchedule } from '@/lib/chitCalculations';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface AuctionBid {
  id: string;
  amount: number;
  createdAt: string;
  user?: { id: string; name: string; phone?: string | null } | null;
}

interface AuctionRecord {
  id: string;
  month: number;
  prizeValue: number;
  status: string;
  payoutStatus?: string | null;
  payoutMode?: string | null;
  payoutDate?: string | null;
  winnerId?: string | null;
  winnerMembershipId?: string | null;
  winner?: { id: string; name: string; phone?: string | null } | null;
  winnerMembership?: { id?: string; customName?: string | null } | null;
  bids?: AuctionBid[];
}

interface GroupAuctionPanelProps {
  group: any;
  members: any[];
  selectedMonth?: number;
  onUpdated: () => Promise<void> | void;
}

export default function GroupAuctionPanel({
  group,
  members,
  selectedMonth,
  onUpdated,
}: GroupAuctionPanelProps) {
  const [auctions, setAuctions] = useState<AuctionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [manualWinnerKey, setManualWinnerKey] = useState<string>('');
  const [payoutModes, setPayoutModes] = useState<Record<string, 'CASH' | 'UPI' | 'BANK'>>({});
  const [updatingPayoutId, setUpdatingPayoutId] = useState<string | null>(null);
  const [fairDrawWinnerId, setFairDrawWinnerId] = useState<string | null>(null);

  const scheduleRows = useMemo(() => {
    if (!group) return [];
    const res = generateChitSchedule({
      calculationType: group.calculationType || 'VARIATION_1',
      totalAmount: Number(group.totalAmount) || 0,
      duration: Number(group.duration) || 1,
      monthlyContribution: Number(group.monthlyContribution) || 0,
      liftedContribution: group.liftedContribution ?? null,
      startBid: group.startBid ?? null,
      startDate: group.startDate ?? null,
      commissionPct: group.commissionPct ?? 5,
      manualSchedule: group.manualSchedule ?? null,
    });
    return res.rows;
  }, [group]);

  const suggestedLiftForMonth = (month: number): number => {
    const row = scheduleRows.find((r) => r.month === month);
    if (row && row.bidAmount > 0) return Math.round(row.bidAmount);
    return Math.round(Number(group?.totalAmount) || 0);
  };

  const fetchGroupAuctions = async () => {
    if (!group?.id) return;
    try {
      const res = await fetch(`/api/groups/${group.id}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.auctions)) {
        setAuctions(data.auctions);
      }
    } catch {
      // non-blocking
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    fetchGroupAuctions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group?.id]);

  const activeAuction = useMemo(
    () => auctions.find((a) => a.status === 'OPEN' || a.status === 'UPCOMING') || null,
    [auctions]
  );

  const closedWinners = useMemo(
    () =>
      auctions
        .filter((a) => Boolean(a.winnerId))
        .sort((a, b) => a.month - b.month),
    [auctions]
  );

  const nextAvailableMonth = useMemo(() => {
    const duration = Math.max(1, Number(group?.duration) || 1);
    const wonMonths = new Set(closedWinners.map((a) => Number(a.month)));
    const preferred = Number(selectedMonth) || Number(group?.currentMonth) || 1;
    if (preferred >= 1 && preferred <= duration && !wonMonths.has(preferred)) {
      return preferred;
    }
    for (let m = 1; m <= duration; m++) {
      if (!wonMonths.has(m)) return m;
    }
    return Math.min(Math.max(1, preferred), duration);
  }, [group?.duration, group?.currentMonth, selectedMonth, closedWinners]);

  const [targetMonth, setTargetMonth] = useState<number>(nextAvailableMonth);
  const [liftInput, setLiftInput] = useState<string>('');

  useEffect(() => {
    if (activeAuction) {
      setLiftInput(
        activeAuction.prizeValue > 0
          ? String(Math.round(activeAuction.prizeValue))
          : String(suggestedLiftForMonth(activeAuction.month))
      );
    } else {
      setTargetMonth(nextAvailableMonth);
      setLiftInput(String(suggestedLiftForMonth(nextAvailableMonth)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAuction?.id, activeAuction?.prizeValue, nextAvailableMonth, group?.id]);

  const eligibleMembers = useMemo(() => {
    const wonMembershipIds = new Set(
      closedWinners.map((a) => a.winnerMembershipId).filter(Boolean) as string[]
    );
    const wonUserIds = new Set(
      closedWinners
        .filter((a) => !a.winnerMembershipId && a.winnerId)
        .map((a) => a.winnerId as string)
    );
    return members.filter((m) => {
      if (m.membershipId && wonMembershipIds.has(m.membershipId)) return false;
      if (!m.membershipId && wonUserIds.has(m.id)) return false;
      if (m.liftedMonths && Array.isArray(m.liftedMonths) && m.liftedMonths.length > 0) return false;
      return true;
    });
  }, [members, closedWinners]);

  const uniqueRequests = useMemo(() => {
    const list = activeAuction?.bids || [];
    const seen = new Set<string>();
    const out: AuctionBid[] = [];
    for (const b of list) {
      const uid = b.user?.id;
      if (!uid || seen.has(uid)) continue;
      seen.add(uid);
      out.push(b);
    }
    return out;
  }, [activeAuction]);

  const handleOpenNewAuction = async () => {
    const liftAmt = Number(liftInput);
    if (!liftAmt || liftAmt <= 0) {
      toast.error('Enter the lift amount for this month');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/auctions/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: group.id,
          month: targetMonth,
          prizeValue: liftAmt,
          openNow: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to open auction');
      toast.success(data.message || `Month ${targetMonth} auction opened & members notified!`);
      await fetchGroupAuctions();
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Could not open auction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenExisting = async () => {
    if (!activeAuction) return;
    const liftAmt = Number(liftInput) || activeAuction.prizeValue;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/auctions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auctionId: activeAuction.id,
          status: 'OPEN',
          prizeValue: liftAmt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to open auction');
      toast.success(`Month ${activeAuction.month} auction opened & members notified!`);
      await fetchGroupAuctions();
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Could not open auction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcceptWinner = async (winnerId: string, winnerLabel: string) => {
    if (!activeAuction) return;
    const liftAmt = Number(liftInput);
    if (!liftAmt || liftAmt <= 0) {
      toast.error('Enter a valid lift amount before accepting winner');
      return;
    }
    setAcceptingId(winnerId);
    try {
      const res = await fetch('/api/admin/auctions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auctionId: activeAuction.id,
          status: 'CLOSED',
          winnerId,
          prizeValue: liftAmt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to accept winner');
      toast.success(`${winnerLabel} won Month ${activeAuction.month} · Payout ₹${liftAmt.toLocaleString('en-IN')}`);
      setManualWinnerKey('');
      setFairDrawWinnerId(null);
      await fetchGroupAuctions();
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Could not accept winner');
    } finally {
      setAcceptingId(null);
    }
  };

  const handleCancelAuction = async () => {
    if (!activeAuction) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/auctions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auctionId: activeAuction.id,
          status: 'CANCELLED',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel auction');
      toast.success(`Month ${activeAuction.month} auction closed without winner`);
      await fetchGroupAuctions();
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Could not cancel auction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePayout = async (winner: AuctionRecord) => {
    const isDisbursed = winner.payoutStatus === 'DISBURSED';
    const nextStatus = isDisbursed ? 'PENDING' : 'DISBURSED';
    const mode = payoutModes[winner.id] || (winner.payoutMode as 'CASH' | 'UPI' | 'BANK') || 'BANK';
    setUpdatingPayoutId(winner.id);
    try {
      const res = await fetch('/api/admin/auctions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auctionId: winner.id,
          payoutStatus: nextStatus,
          payoutMode: mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update payout');
      toast.success(nextStatus === 'DISBURSED' ? `Marked Disbursed (${mode})` : 'Marked Pending');
      await fetchGroupAuctions();
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Could not update payout');
    } finally {
      setUpdatingPayoutId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-[22px] border border-[#ECEEF2] p-12 text-center">
        <Loader2 className="w-7 h-7 text-[#FF5200] animate-spin mx-auto mb-2" />
        <p className="text-xs font-bold text-[#686B78]">Loading auction details...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Active or New Auction Card */}
      {!activeAuction ? (
        <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
              <Gavel size={20} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#181A20]">
                Open Month Auction
              </h3>
              <p className="text-xs text-[#686B78] font-medium mt-0.5">
                All active members are notified automatically. Members simply tap Notify Agent if they want this month&apos;s chit—no money bidding required.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#181A20] block mb-1.5">Auction Month</label>
              <CustomSelect
                value={String(targetMonth)}
                onChange={(val) => {
                  const m = Number(val);
                  setTargetMonth(m);
                  setLiftInput(String(suggestedLiftForMonth(m)));
                }}
                options={Array.from({ length: Math.max(1, Number(group?.duration) || 1) }, (_, i) => {
                  const m = i + 1;
                  const isWon = closedWinners.some((w) => Number(w.month) === m);
                  return {
                    value: String(m),
                    label: isWon ? `Month ${m} (Won)` : `Month ${m}`,
                  };
                })}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#181A20] block mb-1.5">
                Lift Amount to Member (₹)
              </label>
              <div className="relative">
                <IndianRupee
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78] pointer-events-none"
                />
                <input
                  type="number"
                  min={1}
                  value={liftInput}
                  onChange={(e) => setLiftInput(e.target.value)}
                  placeholder="e.g. 60000"
                  className="w-full h-11 pl-9 pr-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-extrabold text-[#181A20] focus:bg-white focus:border-[#FF5200] outline-none tabular-nums"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting || closedWinners.some((w) => Number(w.month) === targetMonth)}
            onClick={handleOpenNewAuction}
            className="w-full h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm shadow-[#FF5200]/20 cursor-pointer transition-all"
          >
            {isSubmitting ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <>
                <Send size={16} />
                Open Month {targetMonth} Auction &amp; Notify Members
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-[22px] border border-[#FFD9C4] shadow-xs p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold',
                  activeAuction.status === 'OPEN'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#FFF3EC] text-[#FF5200] border border-[#FFD9C4]'
                )}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                Month {activeAuction.month} · {activeAuction.status === 'OPEN' ? 'Auction Open' : 'Scheduled'}
              </span>
              <h3 className="text-lg font-extrabold text-[#181A20] mt-2">
                {activeAuction.status === 'OPEN'
                  ? 'Accept a Member as Winner'
                  : 'Ready to Open Auction'}
              </h3>
              <p className="text-xs text-[#686B78] mt-0.5">
                {activeAuction.status === 'OPEN'
                  ? 'Members notified you below. Accepting a member makes them the winner and assigns this lift payout to them.'
                  : 'Open this auction to notify all active members.'}
              </p>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleCancelAuction}
              className="h-9 px-3 rounded-xl border border-[#ECEEF2] text-[#686B78] hover:text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <XCircle size={14} />
              Cancel
            </button>
          </div>

          {/* Editable Lift Amount */}
          <div className="rounded-2xl bg-[#FFF8F4] border border-[#FFD9C4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF5200]">
                Lift Amount Going to Winner
              </p>
              <p className="text-xs text-[#686B78] font-semibold mt-0.5">
                This exact amount will be recorded as the winner&apos;s payout.
              </p>
            </div>
            <div className="relative w-full sm:w-44 shrink-0">
              <IndianRupee
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#181A20] pointer-events-none"
              />
              <input
                type="number"
                min={1}
                value={liftInput}
                onChange={(e) => setLiftInput(e.target.value)}
                className="w-full h-11 pl-9 pr-3.5 rounded-xl border border-[#FFD9C4] bg-white text-sm font-extrabold text-[#181A20] focus:border-[#FF5200] outline-none tabular-nums"
              />
            </div>
          </div>

          {activeAuction.status === 'UPCOMING' ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleOpenExisting}
              className="w-full h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              Open Auction &amp; Notify Members
            </button>
          ) : (
            <>
              {/* Requests from members */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#181A20]">
                      Members Wanting Chit ({uniqueRequests.length})
                    </h4>
                    <span className="text-[11px] font-semibold text-[#686B78]">
                      Tap Accept to declare winner
                    </span>
                  </div>
                  {uniqueRequests.length >= 2 && (
                    <button
                      type="button"
                      disabled={acceptingId !== null}
                      onClick={() => {
                        const arr = new Uint32Array(1);
                        window.crypto.getRandomValues(arr);
                        const chosen = uniqueRequests[arr[0] % uniqueRequests.length];
                        const uid = chosen?.user?.id || null;
                        setFairDrawWinnerId(uid);
                        if (chosen?.user?.name) {
                          toast.success(`Fair Draw picked ${chosen.user.name} — tap Accept to confirm!`);
                        }
                      }}
                      className="h-8 px-3 rounded-xl bg-[#FFF3EC] border border-[#FFD9C4] text-[#FF5200] hover:bg-[#FFE6D6] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Dices size={14} />
                      Fair Draw
                    </button>
                  )}
                </div>

                {uniqueRequests.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] text-center space-y-1">
                    <p className="text-xs font-bold text-[#181A20]">Waiting for member notifications</p>
                    <p className="text-[11px] text-[#686B78]">
                      Members who tap &ldquo;Notify Agent&rdquo; in their passbook will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {uniqueRequests.map((req) => {
                      const uid = req.user?.id || '';
                      const name = req.user?.name || 'Member';
                      const liftNum = Number(liftInput) || activeAuction.prizeValue || 0;
                      const isAccepting = acceptingId === uid;
                      const isFairPick = Boolean(uid && fairDrawWinnerId === uid);
                      return (
                        <div
                          key={req.id}
                          className={cn(
                            'p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors',
                            isFairPick
                              ? 'bg-[#FFF8F4] border-[#FF5200]'
                              : 'bg-[#F8F9FB] border-[#ECEEF2]'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-extrabold text-[#181A20] truncate">{name}</p>
                              {isFairPick && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF5200] text-white text-[10px] font-extrabold">
                                  <Dices size={10} /> Fair Draw Pick
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#686B78] font-semibold mt-0.5">
                              {req.user?.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone size={10} /> {req.user.phone}
                                </span>
                              )}
                              <span>
                                Requested{' '}
                                {new Date(req.createdAt).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!uid || acceptingId !== null}
                            onClick={() => handleAcceptWinner(uid, name)}
                            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            {isAccepting ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <>
                                <UserCheck size={14} />
                                Accept Winner ({formatCurrency(liftNum)})
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Manual Pick Fallback */}
              {eligibleMembers.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <label className="text-xs font-bold text-[#686B78] block">
                    Or pick any eligible member directly
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="w-full sm:flex-1">
                      <CustomSelect
                        value={manualWinnerKey}
                        onChange={setManualWinnerKey}
                        placeholder="Choose member..."
                        options={eligibleMembers.map((m) => ({
                          value: m.membershipId || m.id,
                          label: m.name,
                        }))}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!manualWinnerKey || acceptingId !== null}
                      onClick={() => {
                        const chosen = eligibleMembers.find(
                          (m) => (m.membershipId || m.id) === manualWinnerKey
                        );
                        if (chosen) {
                          handleAcceptWinner(manualWinnerKey, chosen.name || 'Member');
                        }
                      }}
                      className="h-11 px-4 rounded-2xl bg-[#181A20] hover:bg-black disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {acceptingId === manualWinnerKey ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <>
                          <Trophy size={14} />
                          Set Winner ({formatCurrency(Number(liftInput) || activeAuction.prizeValue || 0)})
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Group Winner & Payout History */}
      <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between">
          <div>
            <h4 className="text-sm font-extrabold text-[#181A20]">
              Winners &amp; Lift Payouts ({closedWinners.length})
            </h4>
            <p className="text-[11px] text-[#686B78] font-semibold">
              Lift amount awarded to each month&apos;s accepted winner
            </p>
          </div>
        </div>

        {closedWinners.length === 0 ? (
          <div className="p-8 text-center text-xs font-semibold text-[#686B78]">
            No winners recorded for this group yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {closedWinners.map((w) => {
              const displayName =
                w.winnerMembership?.customName || w.winner?.name || 'Member';
              const isDisbursed = w.payoutStatus === 'DISBURSED';
              const mode =
                payoutModes[w.id] ||
                (w.payoutMode as 'CASH' | 'UPI' | 'BANK') ||
                'BANK';
              const isUpdating = updatingPayoutId === w.id;

              return (
                <div
                  key={w.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                      M{w.month}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#181A20] truncate">
                        {displayName}
                      </p>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold',
                          isDisbursed
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[#FFF3EC] text-[#FF5200]'
                        )}
                      >
                        {isDisbursed ? (
                          <>
                            <CheckCircle2 size={10} /> Disbursed {w.payoutMode ? `(${w.payoutMode})` : ''}
                          </>
                        ) : (
                          <>
                            <Clock size={10} /> Payout Pending
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                    <span className="text-sm font-extrabold text-[#181A20] tabular-nums mr-1">
                      {formatCurrency(w.prizeValue || 0)}
                    </span>

                    {!isDisbursed && (
                      <div className="inline-flex bg-[#F4F5F7] p-0.5 rounded-xl">
                        {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayoutModes((prev) => ({ ...prev, [w.id]: m }))}
                            className={cn(
                              'px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer',
                              mode === m ? 'bg-white text-[#181A20] shadow-xs' : 'text-[#686B78]'
                            )}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => handleTogglePayout(w)}
                      className={cn(
                        'h-8 px-3 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap',
                        isDisbursed
                          ? 'bg-amber-50 border border-amber-200 text-amber-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      )}
                    >
                      {isUpdating ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : isDisbursed ? (
                        'Mark Pending'
                      ) : (
                        'Mark Disbursed'
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

