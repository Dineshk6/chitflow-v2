'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/layout/AdminLayout';
import PageWrapper from '@/components/layout/PageWrapper';
import { formatCurrency, formatDate, cn } from '@/lib/utils';
import { Search, Calendar, User, Loader2, Inbox, CheckCircle2, Clock, Gavel, UserCheck, IndianRupee } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { ChitFilterTabs, type ChitTabGroup } from '@/components/admin/ChitFilterTabs';

interface AuctionBid {
  id: string;
  amount: number;
  createdAt: string;
  user?: { id: string; name: string; phone?: string | null } | null;
}

interface WinnerRecord {
  id: string;
  month: number;
  prizeValue: number;
  winningBid?: number | null;
  status: string;
  payoutStatus?: string | null;
  payoutMode?: string | null;
  payoutDate?: string | null;
  createdAt: string;
  winnerId?: string | null;
  groupId: string;
  winner?: { id: string; name: string; phone?: string | null } | null;
  winnerMembership?: { customName?: string | null } | null;
  group?: { id: string; name: string; totalAmount: number } | null;
  bids?: AuctionBid[];
}

export default function WinnersPage() {
  const [auctions, setAuctions] = useState<WinnerRecord[]>([]);
  const [groups, setGroups] = useState<ChitTabGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updatingPayoutId, setUpdatingPayoutId] = useState<string | null>(null);
  const [payoutModes, setPayoutModes] = useState<Record<string, 'CASH' | 'UPI' | 'BANK'>>({});
  const [liftOverrides, setLiftOverrides] = useState<Record<string, string>>({});
  const [acceptingBidKey, setAcceptingBidKey] = useState<string | null>(null);

  const fetchWinners = async () => {
    try {
      const [aRes, gRes] = await Promise.all([
        fetch('/api/admin/auctions?includeOpen=true'),
        fetch('/api/groups'),
      ]);
      const data = await aRes.json();
      const gData = await gRes.json();
      if (aRes.ok && Array.isArray(data)) {
        setAuctions(data);
      }
      if (gRes.ok && Array.isArray(gData)) {
        const mapped: ChitTabGroup[] = gData.map((g: any) => ({
          id: g.id,
          name: g.name,
          duration: Number(g.duration) || 1,
          currentMonth: Number(g.currentMonth) || 1,
        }));
        setGroups(mapped);
        if (mapped.length > 0) {
          setSelectedGroupId((prev) => (prev && mapped.some((g) => g.id === prev) ? prev : mapped[0].id));
        }
      }
    } catch {
      toast.error('Failed to load winners');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWinners();
  }, []);

  const handleSelectGroup = (id: string) => {
    setSelectedGroupId(id);
    setSelectedMonth('ALL');
  };

  const groupAuctions = useMemo(
    () => (selectedGroupId ? auctions.filter((a) => a.groupId === selectedGroupId) : []),
    [auctions, selectedGroupId]
  );

  const activeMonths = useMemo(
    () => Array.from(new Set(groupAuctions.filter((a) => Boolean(a.winnerId) || a.status === 'OPEN').map((a) => Number(a.month)))),
    [groupAuctions]
  );

  const scopedAuctions = useMemo(
    () =>
      selectedMonth === 'ALL'
        ? groupAuctions
        : groupAuctions.filter((a) => Number(a.month) === selectedMonth),
    [groupAuctions, selectedMonth]
  );

  const winners = useMemo(
    () => scopedAuctions.filter((a) => Boolean(a.winnerId)),
    [scopedAuctions]
  );

  const openAuctions = useMemo(
    () => scopedAuctions.filter((a) => a.status === 'OPEN'),
    [scopedAuctions]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return winners.filter((w) => {
      const name = (w.winnerMembership?.customName || w.winner?.name || '').toLowerCase();
      const groupName = (w.group?.name || '').toLowerCase();
      return name.includes(q) || groupName.includes(q);
    });
  }, [winners, search]);

  const totalPayout = useMemo(
    () => winners.reduce((sum, w) => sum + (w.prizeValue || 0), 0),
    [winners]
  );
  const disbursedTotal = useMemo(
    () => winners.filter((w) => w.payoutStatus === 'DISBURSED').reduce((sum, w) => sum + (w.prizeValue || 0), 0),
    [winners]
  );
  const pendingPayoutTotal = Math.max(0, totalPayout - disbursedTotal);

  const handleAcceptRequest = async (auction: WinnerRecord, userId: string, memberName: string) => {
    const rawLift = liftOverrides[auction.id];
    const liftAmount = rawLift !== undefined && rawLift !== '' ? Number(rawLift) : Number(auction.prizeValue) || 0;
    if (!liftAmount || liftAmount <= 0) {
      toast.error('Enter a valid lift amount first');
      return;
    }
    const key = `${auction.id}:${userId}`;
    setAcceptingBidKey(key);
    try {
      const res = await fetch('/api/admin/auctions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auctionId: auction.id,
          status: 'CLOSED',
          winnerId: userId,
          prizeValue: liftAmount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to accept winner');
      toast.success(`${memberName} accepted as Month ${auction.month} winner (₹${liftAmount.toLocaleString('en-IN')})`);
      await fetchWinners();
    } catch (err: any) {
      toast.error(err.message || 'Could not accept winner');
    } finally {
      setAcceptingBidKey(null);
    }
  };

  const handleTogglePayout = async (winner: WinnerRecord) => {
    const isCurrentlyDisbursed = winner.payoutStatus === 'DISBURSED';
    const nextStatus = isCurrentlyDisbursed ? 'PENDING' : 'DISBURSED';
    const mode = payoutModes[winner.id] || 'BANK';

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
      if (!res.ok) throw new Error(data.error || 'Failed');
      setAuctions((prev) =>
        prev.map((a) =>
          a.id === winner.id
            ? {
                ...a,
                payoutStatus: nextStatus,
                payoutMode: nextStatus === 'DISBURSED' ? mode : null,
                payoutDate: nextStatus === 'DISBURSED' ? new Date().toISOString() : null,
              }
            : a
        )
      );
      toast.success(nextStatus === 'DISBURSED' ? `Payout marked Disbursed (${mode})` : 'Payout marked Pending');
    } catch (err: any) {
      toast.error(err.message || 'Could not update payout');
    } finally {
      setUpdatingPayoutId(null);
    }
  };

  return (
    <AdminLayout>
      <PageWrapper>
        <div className="space-y-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
              Winners &amp; Payouts
            </h1>
            <p className="text-xs text-[#686B78] font-semibold mt-0.5">
              Track chit lifts, prize payouts, and incoming member auction bids
            </p>
          </div>

          {/* Chit-Wise & Month Tabs */}
          <ChitFilterTabs
            groups={groups}
            selectedGroupId={selectedGroupId}
            onSelect={handleSelectGroup}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            includeAllMonths={true}
            allMonthsLabel="All Months"
            activeMonths={activeMonths}
          />

          {/* Compact 3-Metric Payout Summary */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white p-3.5 sm:p-4 rounded-[18px] border border-[#ECEEF2] shadow-xs">
              <p className="text-[11px] text-[#686B78] font-bold">Total Winners</p>
              <h3 className="text-base sm:text-xl font-extrabold text-[#181A20] tabular-nums mt-0.5">
                {winners.length}
              </h3>
            </div>
            <div className="bg-white p-3.5 sm:p-4 rounded-[18px] border border-[#ECEEF2] shadow-xs">
              <p className="text-[11px] text-[#686B78] font-bold">Disbursed</p>
              <h3 className="text-base sm:text-xl font-extrabold text-emerald-700 tabular-nums mt-0.5 truncate">
                {formatCurrency(disbursedTotal)}
              </h3>
            </div>
            <div className="bg-white p-3.5 sm:p-4 rounded-[18px] border border-[#ECEEF2] shadow-xs">
              <p className="text-[11px] text-[#686B78] font-bold">Pending Payout</p>
              <h3 className="text-base sm:text-xl font-extrabold text-[#FF5200] tabular-nums mt-0.5 truncate">
                {formatCurrency(pendingPayoutTotal)}
              </h3>
            </div>
          </div>

          {/* Open Auctions & Incoming Member Lift Requests */}
          {openAuctions.length > 0 && (
            <div className="bg-white rounded-[22px] border border-[#FFD9C4] p-4 sm:p-5 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
                    <Gavel size={15} />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#181A20]">Open Auctions &amp; Lift Requests</h2>
                    <p className="text-[11px] text-[#686B78]">Accept a requesting member to award this month&apos;s lift payout</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {openAuctions.map((a) => {
                  const uniqueBids: AuctionBid[] = [];
                  const seen = new Set<string>();
                  for (const b of a.bids || []) {
                    const uid = b.user?.id;
                    if (!uid || seen.has(uid)) continue;
                    seen.add(uid);
                    uniqueBids.push(b);
                  }
                  const liftVal = liftOverrides[a.id] ?? String(Math.round(a.prizeValue || 0));

                  return (
                    <div key={a.id} className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div>
                          <p className="text-xs font-extrabold text-[#181A20]">
                            {a.group?.name} · Month {a.month}
                          </p>
                          <p className="text-[11px] text-[#686B78] font-semibold">
                            {uniqueBids.length === 0
                              ? 'Open — waiting for member notifications'
                              : `${uniqueBids.length} member${uniqueBids.length === 1 ? '' : 's'} notified you`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative w-32">
                            <IndianRupee size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#686B78]" />
                            <input
                              type="number"
                              min={1}
                              value={liftVal}
                              onChange={(e) => setLiftOverrides((prev) => ({ ...prev, [a.id]: e.target.value }))}
                              aria-label="Lift amount"
                              className="w-full h-8 pl-7 pr-2 rounded-xl border border-[#FFD9C4] bg-white text-xs font-extrabold text-[#181A20] tabular-nums outline-none focus:border-[#FF5200]"
                            />
                          </div>
                          <Link
                            href={`/admin/groups/${a.groupId}?tab=auction`}
                            className="h-8 px-3 rounded-xl border border-[#ECEEF2] bg-white text-[#181A20] text-xs font-bold inline-flex items-center shrink-0 hover:border-[#FFD9C4]"
                          >
                            Manage
                          </Link>
                        </div>
                      </div>

                      {uniqueBids.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-200/60">
                          {uniqueBids.map((b) => {
                            const uid = b.user?.id || '';
                            const mName = b.user?.name || 'Member';
                            const busy = acceptingBidKey === `${a.id}:${uid}`;
                            return (
                              <div key={b.id} className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-[#ECEEF2]">
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-[#181A20] truncate">{mName}</p>
                                  {b.user?.phone && (
                                    <p className="text-[10px] font-semibold text-[#686B78]">{b.user.phone}</p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  disabled={!uid || acceptingBidKey !== null}
                                  onClick={() => handleAcceptRequest(a, uid, mName)}
                                  className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  {busy ? <Loader2 size={12} className="animate-spin" /> : <><UserCheck size={12} /> Accept Winner</>}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Winner Payout List */}
          <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#ECEEF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-extrabold text-sm sm:text-base text-[#181A20]">Winner Payout History</h2>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={15} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search winners or group..."
                  className="w-full h-10 pl-9 pr-4 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-xs font-semibold text-[#181A20] focus:outline-none focus:bg-white focus:border-[#FF5200]"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="py-16 text-center">
                <Loader2 className="w-8 h-8 text-[#FF5200] animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-[#686B78]">Loading winners...</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 px-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mx-auto mb-3">
                  <Inbox size={22} />
                </div>
                <p className="text-sm font-extrabold text-[#181A20]">No winners recorded yet</p>
                <p className="text-xs text-[#686B78] mt-1">
                  Select a winner inside any group&apos;s Payments tab to see lift history here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((winner, idx) => {
                  const displayName = winner.winnerMembership?.customName || winner.winner?.name || 'Member';
                  const isDisbursed = winner.payoutStatus === 'DISBURSED';
                  const isUpdating = updatingPayoutId === winner.id;
                  const mode = payoutModes[winner.id] || (winner.payoutMode as any) || 'BANK';

                  return (
                    <motion.div
                      key={winner.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 sm:px-6 hover:bg-[#F8F9FB] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
                          <User size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-extrabold text-[#181A20] truncate">{displayName}</h4>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold',
                                isDisbursed
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-[#FFF3EC] text-[#FF5200]'
                              )}
                            >
                              {isDisbursed ? (
                                <>
                                  <CheckCircle2 size={10} /> Disbursed {winner.payoutMode ? `(${winner.payoutMode})` : ''}
                                </>
                              ) : (
                                <>
                                  <Clock size={10} /> Payout Pending
                                </>
                              )}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-[#686B78] font-semibold flex-wrap">
                            <span>Month {winner.month}</span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <Calendar size={11} />
                              {formatDate(winner.payoutDate || winner.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 shrink-0">
                        <p className="text-sm font-extrabold text-[#181A20] tabular-nums mr-1">
                          {formatCurrency(winner.prizeValue || 0)}
                        </p>

                        {!isDisbursed && (
                          <div className="inline-flex bg-[#F4F5F7] p-0.5 rounded-xl">
                            {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPayoutModes((prev) => ({ ...prev, [winner.id]: m }))}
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
                          onClick={() => handleTogglePayout(winner)}
                          className={cn(
                            'h-8 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                            isDisbursed
                              ? 'bg-amber-50 border border-amber-200 text-amber-800'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          )}
                        >
                          {isUpdating ? <Loader2 size={13} className="animate-spin" /> : isDisbursed ? 'Mark Pending' : 'Mark Disbursed'}
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PageWrapper>
    </AdminLayout>
  );
}
