'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Trophy,
  LogOut,
  Phone,
  ChevronDown,
  ChevronRight,
  Loader2,
  Send,
  MessageCircle,
  Inbox,
  X,
  Search,
  Download,
  Home,
  Bell,
  QrCode,
  Copy,
  Gavel,
  FileText,
} from 'lucide-react';
import { formatCurrency, cn, formatTimeAgo } from '@/lib/utils';
import { arrearsIntoMonth, baseInstallment } from '@/lib/arrears';
import { downloadMemberPassbookPdf } from '@/lib/memberPassbookPdf';
import { downloadPaymentReceiptPdf } from '@/lib/paymentReceiptPdf';
import { toast } from 'sonner';
import { clearAllAuthSessions } from '@/lib/auth-client';
import { buildPaymentReceiptWhatsAppMessage, openWhatsApp } from '@/lib/whatsapp';
import { MemberDashboardSkeleton } from '@/components/ui/Skeleton';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { ChitFlowMark } from '@/components/brand/ChitFlowLogo';
import InstallAppButton from '@/components/pwa/InstallAppButton';
import ShareAppButton from '@/components/pwa/ShareAppButton';
import UpiQrCode from '@/components/member/UpiQrCode';

function getPaidCount(gd: { paidCount?: number; payments?: { status: string; month: number }[] }) {
  if (typeof gd.paidCount === 'number') return gd.paidCount;
  return new Set((gd.payments ?? []).filter((p) => p.status === 'PAID').map((p) => p.month)).size;
}

function getPaidCash(payment: { status?: string; amount?: number; paidAmount?: number | null } | undefined) {
  if (!payment) return 0;
  if (payment.paidAmount !== null && payment.paidAmount !== undefined) {
    return Number(payment.paidAmount) || 0;
  }
  return payment.status === 'PAID' ? Number(payment.amount) || 0 : 0;
}

type MemberTab = 'chits' | 'messages' | 'ask';

export default function MemberDashboard() {
  const router = useRouter();
  const [session, setSession] = useState<{ name: string; phone: string; memberId: string } | null>(null);
  const [groupData, setGroupData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<MemberTab>('chits');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [memberMessage, setMemberMessage] = useState('');
  const [messageGroupId, setMessageGroupId] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);

  // UPI / UTR Modal state
  const [upiModal, setUpiModal] = useState<{
    gd: any;
    month: number;
    amount: number;
  } | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [utrNote, setUtrNote] = useState('');
  const [isSubmittingUtr, setIsSubmittingUtr] = useState(false);

  // Live Auction Lift Request state
  const [requestingAuctionId, setRequestingAuctionId] = useState<string | null>(null);

  const fetchNotifications = async (memberId: string) => {
    try {
      const res = await fetch(`/api/member/notifications?memberId=${memberId}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(Array.isArray(data) ? data : []);
      }
    } catch {
      // non-blocking
    }
  };

  const fetchDashboard = async (memberId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/member/dashboard?memberId=${memberId}`);
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setGroupData(data);
      if (data.length > 0) setExpandedGroup((prev) => prev || data[0].membershipId || data[0].group.id);
    } catch {
      toast.error('Failed to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const stored = localStorage.getItem('memberSession');
    if (!stored) {
      router.replace('/auth/member/login');
      return;
    }
    const parsed = JSON.parse(stored);
    setSession(parsed);
    fetchDashboard(parsed.memberId);
    fetchNotifications(parsed.memberId);
  }, [router]);

  const markNotifRead = async (id: string) => {
    const memberId = session?.memberId;
    if (!memberId) return;
    try {
      await fetch('/api/member/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, id }),
      });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      // ignore
    }
  };

  const sendMessageToAgent = async () => {
    const memberId = session?.memberId;
    if (!memberId || !memberMessage.trim()) {
      toast.error('Type a message first');
      return;
    }
    setIsSendingMessage(true);
    try {
      const res = await fetch('/api/member/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId,
          message: memberMessage.trim(),
          ...(messageGroupId ? { groupId: messageGroupId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('Message sent to your agent');
      setMemberMessage('');
      setActiveTab('messages');
    } catch (err: any) {
      toast.error(err.message || 'Could not send message');
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upiModal || !session?.memberId) return;
    setIsSubmittingUtr(true);
    try {
      const res = await fetch('/api/member/submit-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: session.memberId,
          groupId: upiModal.gd.group.id,
          membershipId: upiModal.gd.membershipId,
          month: upiModal.month,
          amount: upiModal.amount,
          utrNumber: utrInput,
          note: utrNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('UTR submitted to your agent');
      setUpiModal(null);
      setUtrInput('');
      setUtrNote('');
      fetchDashboard(session.memberId);
    } catch (err: any) {
      toast.error(err.message || 'Could not submit UTR');
    } finally {
      setIsSubmittingUtr(false);
    }
  };

  const handleNotifyAuctionLift = async (gd: any) => {
    if (!gd?.openAuction?.id || !session?.memberId) return;
    setRequestingAuctionId(gd.openAuction.id);
    try {
      const res = await fetch('/api/member/bids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: session.memberId,
          auctionId: gd.openAuction.id,
          membershipId: gd.membershipId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success(data.message || 'Notified your agent!');
      setGroupData((prev) =>
        prev.map((item) =>
          item.membershipId === gd.membershipId && item.openAuction?.id === gd.openAuction.id
            ? {
                ...item,
                openAuction: { ...item.openAuction, myRequestSent: true, myBid: 0 },
              }
            : item
        )
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to notify agent');
    } finally {
      setRequestingAuctionId(null);
    }
  };

  const handleLogout = async () => {
    await clearAllAuthSessions();
    localStorage.removeItem('memberSession');
    router.push('/auth/member/login');
  };

  const totalPaid = useMemo(() => groupData.reduce((s, g) => s + (g.totalPaid || 0), 0), [groupData]);
  const totalWins = useMemo(() => groupData.reduce((s, g) => s + (g.myWins?.length || 0), 0), [groupData]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groupData;
    return groupData.filter((g) => (g.group?.name || '').toLowerCase().includes(q));
  }, [groupData, searchQuery]);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  const nextDue = (gd: any) => {
    const duration = gd.group?.duration ?? 0;
    const paidMonths = new Set(
      (gd.payments ?? []).filter((p: { status: string }) => p.status === 'PAID').map((p: { month: number }) => p.month)
    );
    for (let month = 1; month <= duration; month += 1) {
      if (!paidMonths.has(month)) {
        const payment = (gd.payments ?? []).find((p: { month: number }) => p.month === month);
        const liftedBefore = (gd.myWins ?? []).some((w: number) => w < month);
        const base = baseInstallment(gd.group, liftedBefore);
        const carried = arrearsIntoMonth(gd.payments, month);
        const totalDue = payment?.paidAmount != null ? Number(payment.amount) : Math.max(Number(payment?.amount) || 0, base + carried);
        const paidSoFar = getPaidCash(payment);
        const remaining = Math.max(0, totalDue - paidSoFar);
        return {
          month,
          totalDue,
          paidSoFar,
          remaining,
          amount: remaining > 0 ? remaining : totalDue,
          utrNumber: payment?.utrNumber || null,
        };
      }
    }
    return null;
  };

  const upcomingDueItem = (() => {
    for (const gd of groupData) {
      const d = nextDue(gd);
      if (d) return { gd, due: d };
    }
    return null;
  })();

  const whatsappAgent = (gd: any, note?: string) => {
    const phone = gd.agent?.phone;
    if (!phone) {
      toast.error('Your agent has not saved a mobile number');
      return;
    }
    const due = nextDue(gd);
    const lines = [
      `Hi ${gd.agent?.name || ''},`.trim(),
      `This is ${session?.name || 'a member'}${session?.phone ? ` (${session.phone})` : ''} from *${gd.group?.name}*.`,
    ];
    if (note) {
      lines.push('', note);
    } else if (due) {
      if (due.paidSoFar > 0) {
        lines.push(
          '',
          `Month ${due.month}: paid ${formatCurrency(due.paidSoFar)} out of ${formatCurrency(due.totalDue)}, balance ${formatCurrency(due.remaining)}.`
        );
      } else {
        lines.push('', `My next due is Month ${due.month} (${formatCurrency(due.totalDue)}).`);
      }
    }
    openWhatsApp(phone, lines.filter(Boolean).join('\n'));
  };

  const messageTarget = () => {
    if (messageGroupId) return groupData.find((g) => g.group.id === messageGroupId);
    if (groupData.length === 1) return groupData[0];
    return null;
  };

  if (isLoading) {
    return <MemberDashboardSkeleton />;
  }

  const firstName = (session?.name || 'Member').trim().split(/\s+/)[0];
  const todayDay = new Date().getDate();

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#181A20] antialiased pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {/* Compact Pure White Top Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#ECEEF2] safe-top">
        <div className="max-w-xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <ChitFlowMark size={30} />
            <div className="min-w-0">
              <p className="font-extrabold text-sm text-[#181A20] truncate leading-none">
                Hi, {firstName}
              </p>
              <p className="text-[11px] font-semibold text-[#686B78] mt-0.5 leading-none truncate">
                {session?.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <InstallAppButton label="App" className="whitespace-nowrap" />
            <ShareAppButton compact />
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              aria-label="Logout"
              className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-rose-50 hover:text-rose-600 text-[#686B78] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-3.5 pt-3.5 space-y-3.5">
        {/* ================= TAB 1: PASSBOOK HOME ================= */}
        {activeTab === 'chits' && (
          <>
            {/* Single Clean Flagship Passbook Summary Card */}
            <section className="bg-white rounded-[22px] border border-[#ECEEF2] p-4 sm:p-5 shadow-[0_2px_10px_rgba(17,24,39,0.03)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#686B78]">
                    Total Paid
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#181A20] tabular-nums tracking-tight mt-0.5">
                    {formatCurrency(totalPaid)}
                  </p>
                </div>

                {upcomingDueItem ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUtrInput(upcomingDueItem.due.utrNumber || '');
                      setUpiModal({
                        gd: upcomingDueItem.gd,
                        month: upcomingDueItem.due.month,
                        amount: upcomingDueItem.due.amount,
                      });
                    }}
                    className="h-9 px-3.5 rounded-full bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shadow-[#FF5200]/20 shrink-0 active:scale-95 transition-all cursor-pointer"
                  >
                    <QrCode size={14} />
                    Pay {formatCurrency(upcomingDueItem.due.amount)}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-[11px] font-extrabold">
                    <CheckCircle2 size={12} /> All Paid
                  </span>
                )}
              </div>

              <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 divide-x divide-slate-100 text-center">
                <div className="pr-2">
                  <p className="text-[11px] font-bold text-[#686B78]">Chits</p>
                  <p className="text-sm font-extrabold text-[#181A20] mt-0.5 tabular-nums">
                    {groupData.length}
                  </p>
                </div>
                <div className="px-2">
                  <p className="text-[11px] font-bold text-[#686B78]">Wins</p>
                  <p className="text-sm font-extrabold text-[#181A20] mt-0.5 tabular-nums">
                    {totalWins}
                  </p>
                </div>
                <div className="pl-2">
                  <p className="text-[11px] font-bold text-[#686B78]">
                    {upcomingDueItem ? `Due M${upcomingDueItem.due.month}` : 'Next Due'}
                  </p>
                  <p className="text-sm font-extrabold text-[#FF5200] mt-0.5 tabular-nums truncate">
                    {upcomingDueItem ? formatCurrency(upcomingDueItem.due.amount) : '₹0'}
                  </p>
                </div>
              </div>
            </section>

            {/* Search only when member has > 2 groups */}
            {groupData.length > 2 && (
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={15} />
                <input
                  type="text"
                  placeholder="Search chit groups..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 pl-10 pr-9 rounded-2xl bg-white border border-[#ECEEF2] text-sm font-semibold text-[#181A20] placeholder:text-slate-400 outline-none focus:border-[#FF5200]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Clean Chit Cards */}
            <section className="space-y-3">
              {filteredGroups.length === 0 ? (
                <div className="bg-white border border-dashed border-[#E2E5EC] rounded-[22px] py-14 px-6 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mx-auto mb-3">
                    <Inbox size={22} />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#181A20]">No chit groups yet</h3>
                  <p className="text-xs text-[#686B78] mt-1">
                    {searchQuery ? 'Try a different search.' : 'Your enrolled chit groups will appear here.'}
                  </p>
                </div>
              ) : (
                filteredGroups.map((gd, idx) => {
                  const cardKey = gd.membershipId || `${gd.group.id}-${idx}`;
                  const isExpanded = expandedGroup === cardKey || groupData.length === 1;
                  const duration = gd.group?.duration ?? 0;
                  const paidCount = getPaidCount(gd);
                  const pct = duration > 0 ? Math.min(Math.round((paidCount / duration) * 100), 100) : 0;
                  const monthly = gd.group?.monthlyContribution || 0;
                  const due = nextDue(gd);
                  const dueDay = gd.group?.dueDay;
                  const isPastDueDay = Boolean(due && dueDay && todayDay > dueDay);
                  const ticketMatch = typeof gd.ticketName === 'string' ? gd.ticketName.match(/#\d+/)?.[0] : null;

                  return (
                    <article
                      key={cardKey}
                      className="bg-white rounded-[22px] border border-[#ECEEF2] overflow-hidden shadow-[0_2px_10px_rgba(17,24,39,0.03)]"
                    >
                      {/* Clean Card Header */}
                      <div
                        role={groupData.length > 1 ? 'button' : undefined}
                        tabIndex={groupData.length > 1 ? 0 : undefined}
                        onClick={() => {
                          if (groupData.length > 1) {
                            setExpandedGroup(isExpanded ? null : cardKey);
                          }
                        }}
                        className={cn('p-4', groupData.length > 1 && 'cursor-pointer')}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center font-extrabold text-sm shrink-0">
                              {String(gd.group.name || 'G').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="font-extrabold text-[15px] text-[#181A20] truncate">
                                  {gd.group.name}
                                </h3>
                                {ticketMatch && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFF3EC] text-[#FF5200] shrink-0">
                                    Chit {ticketMatch}
                                  </span>
                                )}
                                {dueDay && (
                                  <span
                                    className={cn(
                                      'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0',
                                      isPastDueDay
                                        ? 'bg-rose-50 text-rose-700'
                                        : 'bg-[#F4F5F7] text-[#686B78]'
                                    )}
                                  >
                                    Due {dueDay}th
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#686B78] font-semibold tabular-nums">
                                {formatCurrency(gd.group.totalAmount)} · {formatCurrency(monthly)}/mo · {paidCount}/{duration} paid
                              </p>
                            </div>
                          </div>

                          {groupData.length > 1 && (
                            <div className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center shrink-0">
                              {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            </div>
                          )}
                        </div>

                        {/* Slim Progress Bar */}
                        <div className="mt-3">
                          <div className="w-full h-1.5 bg-[#F1F3F6] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#FF5200] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Open Auction Banner (always visible so member never misses it) */}
                        {gd.openAuction && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-3 rounded-2xl bg-[#FFF3EC] border border-[#FFD9C4] p-3 flex items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-[#FF5200]">
                                <Gavel size={11} /> Month {gd.openAuction.month} Auction Open
                              </span>
                              <p className="text-xs font-extrabold text-[#181A20] mt-0.5 truncate">
                                {gd.openAuction.prizeValue > 0
                                  ? `Lift Amount: ${formatCurrency(gd.openAuction.prizeValue)}`
                                  : 'Open for lift requests'}
                              </p>
                            </div>
                            {Array.isArray(gd.myWins) && gd.myWins.length > 0 ? (
                              <span className="h-8 px-3 rounded-xl bg-amber-100 text-amber-800 text-[11px] font-extrabold inline-flex items-center shrink-0">
                                Already Lifted
                              </span>
                            ) : gd.openAuction.myRequestSent || gd.openAuction.myBid !== null ? (
                              <span className="h-8 px-3 rounded-xl bg-emerald-100 text-emerald-800 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0">
                                <CheckCircle2 size={12} /> Notified Agent
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={requestingAuctionId === gd.openAuction.id}
                                onClick={() => handleNotifyAuctionLift(gd)}
                                className="h-8 px-3.5 rounded-xl bg-[#FF5200] hover:bg-[#E64A00] disabled:opacity-60 text-white text-xs font-extrabold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                              >
                                {requestingAuctionId === gd.openAuction.id ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  'Notify Agent'
                                )}
                              </button>
                            )}
                          </div>
                        )}

                        {/* My Won Lift Payout Strip */}
                        {Array.isArray(gd.lifts) &&
                          gd.lifts
                            .filter((lift: { mine?: boolean; prizeValue?: number }) => lift.mine && (lift.prizeValue ?? 0) > 0)
                            .map((lift: { month: number; prizeValue: number; payoutStatus?: string; payoutMode?: string | null }) => (
                              <div
                                key={`my-win-${lift.month}`}
                                className="mt-2.5 rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                                  <Trophy size={13} className="text-amber-600 shrink-0" />
                                  Won Month {lift.month} · {formatCurrency(lift.prizeValue)}
                                </span>
                                <span
                                  className={cn(
                                    'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0',
                                    lift.payoutStatus === 'DISBURSED'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-white text-amber-800 border border-amber-200'
                                  )}
                                >
                                  {lift.payoutStatus === 'DISBURSED'
                                    ? `Paid${lift.payoutMode ? ` (${lift.payoutMode})` : ''}`
                                    : 'Payout Pending'}
                                </span>
                              </div>
                            ))}

                        {/* Clean Quick Action Row */}
                        <div className="mt-3 flex items-center gap-2">
                          {due && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setUtrInput(due.utrNumber || '');
                                setUpiModal({ gd, month: due.month, amount: due.amount });
                              }}
                              className="flex-1 h-9 rounded-xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <QrCode size={14} />
                              Pay / UTR
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              whatsappAgent(gd);
                            }}
                            className="flex-1 h-9 rounded-xl bg-[#25D366] hover:bg-[#1FB858] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <MessageCircle size={14} />
                            WhatsApp
                          </button>
                          {gd.agent?.phone && (
                            <a
                              href={`tel:${gd.agent.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="w-9 h-9 rounded-xl bg-[#F4F5F7] hover:bg-slate-200 text-[#181A20] flex items-center justify-center shrink-0"
                              title="Call Agent"
                            >
                              <Phone size={14} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadMemberPassbookPdf({
                                memberName: session?.name || 'Member',
                                memberPhone: session?.phone || '',
                                gd,
                              });
                              toast.success('Passbook PDF downloaded');
                            }}
                            aria-label="Download PDF Passbook"
                            title="Download PDF Passbook"
                            className="w-9 h-9 rounded-xl bg-[#F4F5F7] hover:bg-slate-200 text-[#181A20] flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Download size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Clean Schedule Drawer */}
                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="border-t border-[#ECEEF2]"
                          >
                            {/* Partial Payment Carried Notice */}
                            {due && due.paidSoFar > 0 && (
                              <div className="mx-4 mt-3 rounded-2xl bg-[#FFF8F4] border border-[#FFD9C4] px-3.5 py-2.5">
                                <p className="text-xs font-extrabold text-[#181A20]">
                                  Month {due.month}: Paid {formatCurrency(due.paidSoFar)} of {formatCurrency(due.totalDue)}
                                </p>
                                <p className="text-[11px] font-semibold text-[#FF5200] mt-0.5">
                                  Remaining {formatCurrency(due.remaining)} is carried to next month.
                                </p>
                              </div>
                            )}

                            {/* Submitted UTR Pending Notice */}
                            {due && due.utrNumber && (
                              <div className="mx-4 mt-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2">
                                <p className="text-xs font-bold text-emerald-800">
                                  UPI Ref submitted for Month {due.month}: <span className="font-mono">{due.utrNumber}</span> (Pending agent check)
                                </p>
                              </div>
                            )}

                            {Array.isArray(gd.lifts) && gd.lifts.length > 0 && (
                              <div className="px-4 pt-3 flex gap-1.5 overflow-x-auto scrollbar-hide">
                                {gd.lifts.map((lift: { month: number; name: string; mine?: boolean; prizeValue?: number }) => (
                                  <span
                                    key={lift.month}
                                    className={cn(
                                      'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold border',
                                      lift.mine
                                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                                        : 'bg-[#F8F9FB] border-[#ECEEF2] text-[#686B78]'
                                    )}
                                  >
                                    M{lift.month} · {lift.mine ? 'You 🏆' : lift.name}
                                    {lift.prizeValue ? ` (${formatCurrency(lift.prizeValue)})` : ''}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="px-4 pt-3 pb-2 flex items-center justify-between">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#686B78]">
                                Monthly Passbook
                              </span>
                              <button
                                type="button"
                                onClick={() => setPendingOnly((v) => !v)}
                                className={cn(
                                  'h-7 rounded-full px-3 text-[11px] font-bold cursor-pointer transition-colors',
                                  pendingOnly
                                    ? 'bg-[#FF5200] text-white'
                                    : 'bg-[#F4F5F7] text-[#686B78]'
                                )}
                              >
                                {pendingOnly ? 'Due only' : 'All months'}
                              </button>
                            </div>

                            <div className="divide-y divide-slate-100">
                              {Array.from({ length: duration }, (_, i) => i + 1)
                                .filter((month) => {
                                  if (!pendingOnly) return true;
                                  const payment = gd.payments?.find((p: { month: number }) => p.month === month);
                                  return payment?.status !== 'PAID';
                                })
                                .map((month) => {
                                  const payment = gd.payments?.find((p: { month: number }) => p.month === month);
                                  const isPaid = payment?.status === 'PAID';
                                  const paidCash = getPaidCash(payment);
                                  const isPartial = !isPaid && paidCash > 0;
                                  const isWin = gd.myWins?.includes(month);
                                  const liftedBefore = (gd.myWins ?? []).some((w: number) => w < month);
                                  const base = baseInstallment(gd.group, liftedBefore);
                                  const carried = arrearsIntoMonth(gd.payments, month);
                                  const rowDue = payment?.paidAmount != null ? Number(payment.amount) : Math.max(Number(payment?.amount) || 0, base + carried);

                                  return (
                                    <div key={month} className="px-4 py-2.5 flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-3 min-w-0">
                                        <span
                                          className={cn(
                                            'w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0',
                                            isWin
                                              ? 'bg-amber-100 text-amber-800'
                                              : isPaid
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : isPartial
                                                  ? 'bg-[#FFF3EC] text-[#FF5200]'
                                                  : 'bg-[#F4F5F7] text-[#686B78]'
                                          )}
                                        >
                                          M{month}
                                        </span>
                                        <div className="min-w-0">
                                          <p className="text-xs font-extrabold text-[#181A20] tabular-nums">
                                            {isPartial
                                              ? `Paid ${formatCurrency(paidCash)} / ${formatCurrency(rowDue)}`
                                              : formatCurrency(isPaid ? paidCash || rowDue : rowDue)}
                                          </p>
                                          {payment?.paymentMode && (isPaid || isPartial || payment.utrNumber) && (
                                            <p className="text-[10px] font-semibold text-[#686B78]">
                                              {payment.paymentMode}
                                              {payment.utrNumber ? ` · UTR ${payment.utrNumber.slice(0, 12)}` : ''}
                                            </p>
                                          )}
                                          {carried > 0 && !isPaid && (
                                            <p className="text-[10px] font-semibold text-[#FF5200]">
                                              Includes {formatCurrency(carried)} prev due
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {(isPaid || isPartial) && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const receiptId = payment?.id
                                                  ? payment.id.slice(-6).toUpperCase()
                                                  : `${gd.group.id.slice(-4).toUpperCase()}-M${month}`;
                                                downloadPaymentReceiptPdf({
                                                  receiptNo: receiptId,
                                                  memberName: gd.ticketName || session?.name || 'Member',
                                                  memberPhone: session?.phone || '',
                                                  groupName: gd.group.name,
                                                  month,
                                                  totalMonths: gd.group.duration,
                                                  amountDue: rowDue,
                                                  amountPaid: paidCash || rowDue,
                                                  isPaid,
                                                  paymentMode: payment?.paymentMode || (payment?.utrNumber ? 'UPI' : 'CASH'),
                                                  utrNumber: payment?.utrNumber,
                                                  paidAt: payment?.paidAt || payment?.updatedAt,
                                                  agentName: gd.agent?.name,
                                                  agentPhone: gd.agent?.phone,
                                                  agentUpiId: gd.agent?.upiId,
                                                });
                                                toast.success(`Month ${month} receipt PDF downloaded`);
                                              }}
                                              title="Download Receipt PDF"
                                              className="h-7 px-2 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#181A20] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                            >
                                              <FileText size={11} className="text-[#FF5200]" />
                                              Receipt
                                            </button>
                                            {gd.agent?.phone && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const receiptId = payment?.id
                                                    ? payment.id.slice(-6).toUpperCase()
                                                    : `${gd.group.id.slice(-4).toUpperCase()}-M${month}`;
                                                  const text = buildPaymentReceiptWhatsAppMessage({
                                                    receiptNo: receiptId,
                                                    memberName: gd.ticketName || session?.name || 'Member',
                                                    groupName: gd.group.name,
                                                    month,
                                                    totalMonths: gd.group.duration,
                                                    amountPaid: paidCash || rowDue,
                                                    totalDue: rowDue,
                                                    isPaid,
                                                    paymentMode: payment?.paymentMode || (payment?.utrNumber ? 'UPI' : 'CASH'),
                                                    utrNumber: payment?.utrNumber,
                                                    paidAt: payment?.paidAt || payment?.updatedAt,
                                                    agentName: gd.agent?.name,
                                                  });
                                                  openWhatsApp(gd.agent.phone, text);
                                                }}
                                                title="Share Receipt on WhatsApp"
                                                aria-label="Share Receipt on WhatsApp"
                                                className="w-7 h-7 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#128C7E] inline-flex items-center justify-center cursor-pointer"
                                              >
                                                <MessageCircle size={12} />
                                              </button>
                                            )}
                                          </>
                                        )}

                                        <span
                                          className={cn(
                                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shrink-0',
                                            isWin
                                              ? 'bg-amber-50 text-amber-800'
                                              : isPaid
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : isPartial
                                                  ? 'bg-[#FFF3EC] text-[#FF5200]'
                                                  : 'bg-[#F4F5F7] text-[#686B78]'
                                          )}
                                        >
                                          {isWin ? (
                                            <><Trophy size={10} /> Won</>
                                          ) : isPaid ? (
                                            <><CheckCircle2 size={10} /> Paid</>
                                          ) : isPartial ? (
                                            <><Clock size={10} /> Partial</>
                                          ) : (
                                            <><Clock size={10} /> Due</>
                                          )}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </article>
                  );
                })
              )}
            </section>
          </>
        )}

        {/* ================= TAB 2: MESSAGES INBOX ================= */}
        {activeTab === 'messages' && (
          <section className="space-y-3">
            <div className="bg-white rounded-[22px] border border-[#ECEEF2] p-4 shadow-xs flex items-center justify-between">
              <div>
                <h1 className="text-base font-extrabold text-[#181A20]">Inbox</h1>
                <p className="text-xs text-[#686B78] font-semibold">Updates from your agent</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('ask')}
                className="h-9 px-3.5 rounded-full bg-[#FF5200] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Send size={13} />
                Ask Agent
              </button>
            </div>

            {notifications.length === 0 ? (
              <div className="bg-white rounded-[22px] border border-[#ECEEF2] py-16 px-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mx-auto mb-3">
                  <Inbox size={22} />
                </div>
                <p className="text-sm font-extrabold text-[#181A20]">No messages yet</p>
                <p className="text-xs text-[#686B78] mt-1">Updates from your agent will show up here.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotifRead(n.id)}
                    className={cn(
                      'w-full text-left p-4 rounded-[20px] border transition-all bg-white shadow-xs cursor-pointer',
                      !n.read ? 'border-[#FFD9C4] bg-[#FFF9F6]' : 'border-[#ECEEF2]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#181A20] truncate">{n.title}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-[#FF5200] shrink-0" />}
                    </div>
                    <p className="text-xs sm:text-sm text-[#686B78] mt-1 leading-relaxed">{n.message}</p>
                    <span className="text-[11px] font-semibold text-slate-400 mt-2 block">
                      {formatTimeAgo(n.createdAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 3: ASK AGENT ================= */}
        {activeTab === 'ask' && (
          <section className="bg-white rounded-[22px] border border-[#ECEEF2] p-4 sm:p-5 shadow-xs space-y-4">
            <div>
              <h1 className="text-base font-extrabold text-[#181A20]">Ask Your Agent</h1>
              <p className="text-xs text-[#686B78] mt-0.5">
                Send an in-app note or message directly on WhatsApp.
              </p>
            </div>

            {groupData.length > 1 && (
              <div>
                <label className="text-xs font-bold text-[#181A20] block mb-1.5">Select Group</label>
                <CustomSelect
                  value={messageGroupId}
                  onChange={setMessageGroupId}
                  options={[
                    { value: '', label: 'General inquiry' },
                    ...Array.from(
                      new Map(groupData.map((gd) => [gd.group.id, gd.group.name])).entries()
                    ).map(([value, label]) => ({ value, label })),
                  ]}
                />
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-[#181A20] block mb-1.5">Message</label>
              <textarea
                value={memberMessage}
                onChange={(e) => setMemberMessage(e.target.value)}
                placeholder="Ask about your monthly payment, balance, or next auction..."
                rows={4}
                className="w-full rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] p-3.5 text-sm text-[#181A20] placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={sendMessageToAgent}
                disabled={isSendingMessage || !memberMessage.trim()}
                className="h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSendingMessage ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                Send in App
              </button>
              <button
                type="button"
                onClick={() => {
                  const gd = messageTarget();
                  if (!gd) {
                    toast.error('Choose a group first');
                    return;
                  }
                  if (!memberMessage.trim()) {
                    toast.error('Type a message first');
                    return;
                  }
                  whatsappAgent(gd, memberMessage.trim());
                }}
                className="h-11 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle size={16} />
                Send on WhatsApp
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Swiggy-Clean Bottom Tab Navigation */}
      <nav
        aria-label="Member navigation"
        className="fixed bottom-0 inset-x-0 z-50 border-t border-[#ECEEF2] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(17,24,39,0.04)]"
      >
        <div className="max-w-xl mx-auto grid grid-cols-3 h-15 px-3">
          <button
            type="button"
            onClick={() => setActiveTab('chits')}
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors cursor-pointer',
              activeTab === 'chits' ? 'text-[#FF5200]' : 'text-[#686B78]'
            )}
          >
            <Home size={19} strokeWidth={activeTab === 'chits' ? 2.5 : 2} />
            <span className={cn('text-[11px] leading-none', activeTab === 'chits' ? 'font-extrabold' : 'font-semibold')}>
              Passbook
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors cursor-pointer',
              activeTab === 'messages' ? 'text-[#FF5200]' : 'text-[#686B78]'
            )}
          >
            <div className="relative">
              <Bell size={19} strokeWidth={activeTab === 'messages' ? 2.5 : 2} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FF5200] text-white text-[9px] font-extrabold flex items-center justify-center border border-white">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </div>
            <span className={cn('text-[11px] leading-none', activeTab === 'messages' ? 'font-extrabold' : 'font-semibold')}>
              Inbox
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ask')}
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors cursor-pointer',
              activeTab === 'ask' ? 'text-[#FF5200]' : 'text-[#686B78]'
            )}
          >
            <MessageCircle size={19} strokeWidth={activeTab === 'ask' ? 2.5 : 2} />
            <span className={cn('text-[11px] leading-none', activeTab === 'ask' ? 'font-extrabold' : 'font-semibold')}>
              Support
            </span>
          </button>
        </div>
      </nav>

      {/* UPI Pay & Submit UTR Bottom Sheet */}
      {upiModal && (() => {
        const upiId = upiModal.gd.agent?.upiId || '';
        const upiParams = upiId
          ? `pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiModal.gd.agent?.name || 'ChitFlow')}&am=${upiModal.amount}&tn=${encodeURIComponent(`${upiModal.gd.group.name} M${upiModal.month}`)}&cu=INR`
          : '';
        const upiUri = upiParams ? `upi://pay?${upiParams}` : '';
        const upiApps = upiParams
          ? [
              { label: 'GPay', href: `tez://upi/pay?${upiParams}` },
              { label: 'PhonePe', href: `phonepe://pay?${upiParams}` },
              { label: 'Paytm', href: `paytmmp://pay?${upiParams}` },
              { label: 'All UPI', href: `upi://pay?${upiParams}` },
            ]
          : [];

        return (
          <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] p-0 sm:p-4 sm:items-center">
            <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-6 shadow-2xl border border-[#ECEEF2] space-y-4">
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#181A20]">Pay Month {upiModal.month} Installment</h2>
                  <p className="text-xs text-[#686B78] mt-0.5">
                    {upiModal.gd.group.name} · Due {formatCurrency(upiModal.amount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUpiModal(null)}
                  className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              {upiId ? (
                <div className="rounded-2xl bg-[#FFF8F4] border border-[#FFD9C4] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase text-[#FF5200]">Agent UPI ID</p>
                      <p className="text-sm font-extrabold text-[#181A20] font-mono truncate">{upiId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(upiId);
                        toast.success('UPI ID copied');
                      }}
                      className="h-8 px-2.5 rounded-xl bg-white border border-[#FFD9C4] text-[#FF5200] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Copy size={12} /> Copy
                    </button>
                  </div>

                  <UpiQrCode
                    upiUri={upiUri}
                    upiId={upiId}
                    amount={upiModal.amount}
                    label={`${upiModal.gd.group.name} Month ${upiModal.month}`}
                  />

                  <div className="space-y-1.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#686B78] text-center">
                      Choose UPI App ({formatCurrency(upiModal.amount)})
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {upiApps.map((app) => (
                        <a
                          key={app.label}
                          href={app.href}
                          className="h-9 rounded-xl bg-white border border-[#FFD9C4] hover:border-[#FF5200] hover:bg-[#FF5200] hover:text-white text-[#181A20] text-[11px] font-extrabold flex items-center justify-center transition-colors"
                        >
                          {app.label}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-3 text-xs text-[#686B78]">
                  Pay via Cash or UPI to <span className="font-bold text-[#181A20]">{upiModal.gd.agent?.name || 'your agent'}</span>{upiModal.gd.agent?.phone ? ` (${upiModal.gd.agent.phone})` : ''} and submit your reference ID below.
                </div>
              )}

              <form onSubmit={handleSubmitUtr} className="space-y-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="text-xs font-bold text-[#181A20] block mb-1">
                    Already paid? Enter UTR / Transaction ID *
                  </label>
                  <input
                    required
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value)}
                    placeholder="e.g. 432198765432"
                    className="w-full h-11 px-3.5 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-sm font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] outline-none"
                  />
                </div>
                <div>
                  <input
                    value={utrNote}
                    onChange={(e) => setUtrNote(e.target.value)}
                    placeholder="Optional note (e.g. Paid via GPay)"
                    className="w-full h-10 px-3.5 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-xs font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingUtr || !utrInput.trim()}
                  className="w-full h-11 rounded-2xl bg-[#181A20] hover:bg-black disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmittingUtr ? <Loader2 size={15} className="animate-spin" /> : 'Submit Payment Proof for Verification'}
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Logout Bottom Sheet */}
      {confirmLogout && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] p-0 sm:p-4 sm:items-center">
          <div
            className="w-full max-w-sm rounded-t-[28px] sm:rounded-[28px] bg-white p-6 shadow-2xl border border-[#ECEEF2]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-4 sm:hidden" />
            <h2 id="logout-title" className="text-lg font-extrabold text-[#181A20]">Log out?</h2>
            <p className="mt-1 text-sm text-[#686B78]">You will need your 10-digit mobile number to sign in again.</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="h-11 rounded-2xl border border-[#E2E5EC] text-sm font-bold text-[#181A20] hover:bg-[#F4F5F7] cursor-pointer"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-sm font-bold text-white cursor-pointer"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
