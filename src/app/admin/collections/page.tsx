'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import { formatCurrency, cn } from '@/lib/utils';
import {
  Search,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  X,
  Phone,
  MessageCircle,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import PageWrapper from '@/components/layout/PageWrapper';
import { toast } from 'sonner';
import {
  buildPaymentReceiptWhatsAppMessage,
  buildPaymentStatusWhatsAppMessage,
  openWhatsApp,
} from '@/lib/whatsapp';
import { downloadPaymentReceiptPdf } from '@/lib/paymentReceiptPdf';
import { ChitFilterTabs, type ChitTabGroup } from '@/components/admin/ChitFilterTabs';

function getPaidCash(p: any): number {
  if (p.paidAmount !== null && p.paidAmount !== undefined) {
    return Number(p.paidAmount) || 0;
  }
  return p.status === 'PAID' ? Number(p.amount) || 0 : 0;
}

export default function CollectionsPage() {
  const router = useRouter();
  const [payments, setPayments] = useState<any[]>([]);
  const [groups, setGroups] = useState<ChitTabGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UTR' | 'COLLECTED' | 'PENDING'>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [groupFilter, setGroupFilter] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>(1);
  const [selectedModes, setSelectedModes] = useState<Record<string, 'CASH' | 'UPI' | 'BANK'>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchCollections = async () => {
    try {
      const [cRes, gRes] = await Promise.all([
        fetch('/api/admin/collections'),
        fetch('/api/groups'),
      ]);
      const data = await cRes.json();
      const gData = await gRes.json();
      if (cRes.ok) {
        setPayments(Array.isArray(data) ? data : []);
      } else {
        toast.error(data.error || 'Failed to load collections');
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
          const firstDuration = mapped[0].duration || 1;
          const clampedMonth = Math.min(Math.max(1, mapped[0].currentMonth || 1), firstDuration);
          setGroupFilter((prev) => (prev && mapped.some((g) => g.id === prev) ? prev : mapped[0].id));
          setSelectedMonth((prev) => (prev === 'ALL' ? 'ALL' : clampedMonth));
        }
      }
    } catch {
      toast.error('Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  const handleSelectGroup = (id: string) => {
    setGroupFilter(id);
    const grp = groups.find((g) => g.id === id);
    const duration = grp?.duration || 1;
    setSelectedMonth(Math.min(Math.max(1, grp?.currentMonth || 1), duration));
  };

  const groupPayments = useMemo(
    () => (groupFilter ? payments.filter((p) => p.groupId === groupFilter) : []),
    [payments, groupFilter]
  );

  const activeMonths = useMemo(
    () => Array.from(new Set(groupPayments.map((p) => Number(p.month)).filter((m) => m > 0))),
    [groupPayments]
  );

  const scopedPayments = useMemo(() => {
    const byMonth =
      selectedMonth === 'ALL'
        ? groupPayments
        : groupPayments.filter((p) => Number(p.month) === selectedMonth);

    if (dateFilter === 'ALL') return byMonth;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return byMonth.filter((p) => {
      const paid = getPaidCash(p);
      if (paid <= 0 && p.status !== 'PAID') return false;
      const rawDate = p.paidAt || p.updatedAt;
      if (!rawDate) return false;
      const ts = new Date(rawDate).getTime();
      if (Number.isNaN(ts)) return false;
      if (dateFilter === 'TODAY') return ts >= startOfToday;
      if (dateFilter === 'WEEK') return ts >= startOfWeek;
      return ts >= startOfMonth;
    });
  }, [groupPayments, selectedMonth, dateFilter]);

  const pendingUtrCount = useMemo(
    () => scopedPayments.filter((p) => p.utrNumber && p.status !== 'PAID').length,
    [scopedPayments]
  );

  const summary = useMemo(() => {
    let totalCollected = 0;
    let totalPending = 0;
    let cashTotal = 0;
    let upiBankTotal = 0;

    for (const p of scopedPayments) {
      const due = Number(p.amount) || 0;
      const paid = getPaidCash(p);
      totalCollected += paid;
      totalPending += Math.max(0, due - paid);
      if (paid > 0) {
        if (p.paymentMode === 'UPI' || p.paymentMode === 'BANK') {
          upiBankTotal += paid;
        } else {
          cashTotal += paid;
        }
      }
    }
    return {
      totalCollected,
      totalPending,
      cashTotal,
      upiBankTotal,
      totalCount: scopedPayments.length,
    };
  }, [scopedPayments]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedPayments.filter((p) => {
      const paid = getPaidCash(p);
      if (statusFilter === 'UTR' && !(p.utrNumber && p.status !== 'PAID')) return false;
      if (statusFilter === 'COLLECTED' && paid <= 0 && p.status !== 'PAID') return false;
      if (statusFilter === 'PENDING' && p.status === 'PAID') return false;

      if (!q) return true;
      const memberLabel = (p.membership?.customName || p.user?.name || '').toLowerCase();
      const groupName = (p.group?.name || '').toLowerCase();
      const phone = (p.user?.phone || p.user?.mobile || '').toLowerCase();
      const utr = (p.utrNumber || '').toLowerCase();
      const monthLabel = `m${p.month}`;
      return (
        memberLabel.includes(q) ||
        groupName.includes(q) ||
        phone.includes(q) ||
        utr.includes(q) ||
        monthLabel.includes(q)
      );
    });
  }, [scopedPayments, searchQuery, statusFilter]);

  const handleTogglePaid = async (payment: any) => {
    const isCurrentlyPaid = payment.status === 'PAID';
    const nextStatus = isCurrentlyPaid ? 'PENDING' : 'PAID';
    const nextPaidAmount = nextStatus === 'PAID' ? Number(payment.amount) || 0 : null;
    const mode = nextStatus === 'PAID'
      ? (selectedModes[payment.id] || payment.paymentMode || (payment.utrNumber ? 'UPI' : 'CASH'))
      : null;

    setUpdatingId(payment.id);
    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: payment.userId,
          membershipId: payment.membershipId || undefined,
          groupId: payment.groupId,
          month: payment.month,
          status: nextStatus,
          amount: Number(payment.amount) || 0,
          paidAmount: nextPaidAmount,
          paymentMode: mode,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update status');
      }
      setPayments((prev) =>
        prev.map((p) =>
          p.id === payment.id
            ? { ...p, status: nextStatus, paidAmount: nextPaidAmount, paymentMode: mode }
            : p
        )
      );
      toast.success(nextStatus === 'PAID' ? `Marked PAID (${mode})` : 'Marked Pending');
    } catch (error: any) {
      toast.error(error.message || 'Update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDownloadReceipt = (payment: any) => {
    const paidCash = getPaidCash(payment);
    const totalDue = Number(payment.amount) || 0;
    const isPaid = payment.status === 'PAID';
    downloadPaymentReceiptPdf({
      receiptNo: payment.id.slice(-6).toUpperCase(),
      memberName: payment.membership?.customName || payment.user?.name || 'Member',
      memberPhone: payment.user?.phone || payment.user?.mobile || '',
      groupName: payment.group?.name || 'Chit Group',
      month: payment.month,
      totalMonths: payment.group?.duration,
      amountDue: totalDue,
      amountPaid: paidCash || totalDue,
      isPaid,
      paymentMode: payment.paymentMode || (payment.utrNumber ? 'UPI' : 'CASH'),
      utrNumber: payment.utrNumber,
      paidAt: payment.paidAt || payment.updatedAt,
      agentName: payment.group?.admin?.name,
      agentPhone: payment.group?.admin?.phone || payment.group?.admin?.mobile,
      agentUpiId: payment.group?.admin?.upiId,
    });
    toast.success(`Month ${payment.month} receipt PDF downloaded`);
  };

  const handleWhatsApp = (payment: any) => {
    const phone = payment.user?.phone || payment.user?.mobile;
    if (!phone) {
      toast.error('No phone number for this member');
      return;
    }
    const baseDue = Number(payment.group?.monthlyContribution) || Number(payment.amount) || 0;
    const totalDue = Number(payment.amount) || baseDue;
    const carriedIn = Math.max(0, totalDue - baseDue);
    const paidCash = getPaidCash(payment);
    const memberName = payment.membership?.customName || payment.user?.name || 'Member';
    const groupName = payment.group?.name || 'Chit Group';

    const text =
      payment.status === 'PAID'
        ? buildPaymentReceiptWhatsAppMessage({
            receiptNo: payment.id.slice(-6).toUpperCase(),
            memberName,
            groupName,
            month: payment.month,
            totalMonths: payment.group?.duration,
            amountPaid: paidCash || totalDue,
            totalDue,
            isPaid: true,
            paymentMode: payment.paymentMode || (payment.utrNumber ? 'UPI' : 'CASH'),
            utrNumber: payment.utrNumber,
            paidAt: payment.paidAt || payment.updatedAt,
            agentName: payment.group?.admin?.name,
            dashboardUrl: `${window.location.origin}/auth/member/login`,
          })
        : buildPaymentStatusWhatsAppMessage({
            memberName,
            groupName,
            month: payment.month,
            totalMonths: payment.group?.duration,
            baseDue,
            carriedIn,
            totalDue,
            paidAmount: payment.paidAmount,
            isPaid: false,
            nextMonthBaseDue: baseDue,
            dashboardUrl: `${window.location.origin}/auth/member/login`,
          });
    openWhatsApp(phone, text);
  };

  const exportCsv = () => {
    if (!filteredPayments.length) {
      toast.error('No records to export');
      return;
    }
    const headers = ['ID', 'Member', 'Phone', 'Group', 'Month', 'Due', 'Collected', 'Mode', 'UTR', 'Status'];
    const rows = filteredPayments.map((p) => [
      p.id.slice(-6).toUpperCase(),
      p.membership?.customName || p.user?.name || '',
      p.user?.phone || p.user?.mobile || '',
      p.group?.name || '',
      `M${p.month}`,
      p.amount || 0,
      getPaidCash(p),
      p.paymentMode || '',
      p.utrNumber || '',
      getPaidCash(p) > 0 && p.status !== 'PAID' ? 'PARTIAL' : p.status || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chitflow-collections.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Collections CSV exported');
  };

  return (
    <AdminLayout>
      <PageWrapper>
        <div className="space-y-4">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
                Collections
              </h1>
              <p className="text-xs text-[#686B78] font-semibold mt-0.5">
                Quick payment verification, Cash vs UPI split &amp; ledger
              </p>
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="h-10 px-4 rounded-full bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shadow-[#FF5200]/20 shrink-0 cursor-pointer"
            >
              <Download size={15} />
              CSV
            </button>
          </div>

          {/* Chit-Wise & Month Tabs */}
          <ChitFilterTabs
            groups={groups}
            selectedGroupId={groupFilter}
            onSelect={handleSelectGroup}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            includeAllMonths={true}
            allMonthsLabel="All"
            activeMonths={activeMonths}
          />

          {/* Compact 4-Metric Financial + Mode Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-[18px] bg-white border border-[#ECEEF2] p-3.5 shadow-xs">
              <p className="text-[11px] font-bold text-[#686B78]">Total Collected</p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold text-emerald-700 tabular-nums">
                {formatCurrency(summary.totalCollected)}
              </p>
            </div>
            <div className="rounded-[18px] bg-white border border-[#ECEEF2] p-3.5 shadow-xs">
              <p className="text-[11px] font-bold text-[#686B78]">Pending Dues</p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold text-[#FF5200] tabular-nums">
                {formatCurrency(summary.totalPending)}
              </p>
            </div>
            <div className="rounded-[18px] bg-white border border-[#ECEEF2] p-3.5 shadow-xs">
              <p className="text-[11px] font-bold text-[#686B78]">Cash Collected</p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold text-[#181A20] tabular-nums">
                {formatCurrency(summary.cashTotal)}
              </p>
            </div>
            <div className="rounded-[18px] bg-white border border-[#ECEEF2] p-3.5 shadow-xs">
              <p className="text-[11px] font-bold text-[#686B78]">UPI / Bank</p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold text-[#181A20] tabular-nums">
                {formatCurrency(summary.upiBankTotal)}
              </p>
            </div>
          </div>

          {/* Search & Filter Pills */}
          <div className="space-y-2.5">
            <div className="flex flex-col lg:flex-row gap-2.5">
              <div className="relative w-full lg:flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={16} />
                <input
                  type="text"
                  placeholder="Search member, phone, UTR, or M1..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-11 pl-10 pr-9 rounded-2xl border border-[#ECEEF2] bg-white text-sm font-semibold text-[#181A20] placeholder:text-slate-400 focus:outline-none focus:border-[#FF5200] shadow-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="inline-flex bg-white border border-[#ECEEF2] p-1 rounded-2xl shadow-xs overflow-x-auto scrollbar-hide">
                {[
                  { key: 'ALL', label: 'All' },
                  { key: 'UTR', label: `Verify UTR (${pendingUtrCount})` },
                  { key: 'COLLECTED', label: 'Paid / Partial' },
                  { key: 'PENDING', label: 'Pending Due' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key as any)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                      statusFilter === tab.key
                        ? 'bg-[#FF5200] text-white'
                        : 'text-[#686B78] hover:text-[#181A20]'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Cash / UPI Reconciliation Date Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
              <span className="text-[11px] font-extrabold text-[#686B78] mr-1 shrink-0">Collection Date:</span>
              {(
                [
                  { key: 'ALL', label: 'All Dates' },
                  { key: 'TODAY', label: 'Today' },
                  { key: 'WEEK', label: 'Last 7 Days' },
                  { key: 'MONTH', label: 'This Month' },
                ] as const
              ).map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setDateFilter(d.key)}
                  className={cn(
                    'h-8 px-3 rounded-full text-[11px] font-extrabold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    dateFilter === d.key
                      ? 'bg-[#181A20] text-white border-[#181A20]'
                      : 'bg-white text-[#686B78] border-[#ECEEF2] hover:text-[#181A20]'
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Unified Zero-Scroll Ledger List */}
          <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] overflow-hidden">
            {isLoading ? (
              <div className="py-16 text-center">
                <Loader2 className="w-8 h-8 text-[#FF5200] animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-[#686B78]">Fetching ledger...</p>
              </div>
            ) : filteredPayments.length === 0 ? (
              <div className="py-16 text-center text-sm font-semibold text-[#686B78]">
                No transactions found.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredPayments.map((payment) => {
                  const paidCash = getPaidCash(payment);
                  const isPaid = payment.status === 'PAID';
                  const isPartial = !isPaid && paidCash > 0;
                  const memberName = payment.membership?.customName || payment.user?.name || 'Member';
                  const contact = payment.user?.phone || payment.user?.mobile || '';
                  const isUpdating = updatingId === payment.id;
                  const currentMode = selectedModes[payment.id] || payment.paymentMode || (payment.utrNumber ? 'UPI' : 'CASH');
                  const utrShort =
                    payment.utrNumber && payment.utrNumber.length > 10
                      ? `UTR …${payment.utrNumber.slice(-8)}`
                      : payment.utrNumber
                        ? `UTR ${payment.utrNumber}`
                        : '';

                  return (
                    <div
                      key={payment.id}
                      className="p-4 sm:px-5 hover:bg-[#F8F9FB] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      {/* Left: Month Badge, Member, Status & Single-Line Group */}
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <div
                          className={cn(
                            'w-10 h-10 rounded-2xl text-xs font-extrabold flex items-center justify-center shrink-0',
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700'
                              : isPartial
                                ? 'bg-[#FFF3EC] text-[#FF5200]'
                                : 'bg-[#F4F5F7] text-[#181A20]'
                          )}
                        >
                          M{payment.month}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-extrabold text-[#181A20] truncate max-w-[180px] sm:max-w-none">
                              {memberName}
                            </p>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0',
                                isPaid
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : isPartial
                                    ? 'bg-[#FFF3EC] text-[#FF5200]'
                                    : 'bg-[#F4F5F7] text-[#686B78]'
                              )}
                            >
                              {isPaid ? (
                                <CheckCircle2 size={10} />
                              ) : payment.status === 'PENDING' ? (
                                <Clock size={10} />
                              ) : (
                                <AlertCircle size={10} />
                              )}
                              {isPaid
                                ? `Paid${payment.paymentMode ? ` · ${payment.paymentMode}` : ''}`
                                : isPartial
                                  ? 'Partial'
                                  : 'Pending'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-[#686B78] font-medium">
                            {contact && (
                              <span className="inline-flex items-center gap-1">
                                <Phone size={11} className="text-slate-400" />
                                {contact}
                              </span>
                            )}
                            {utrShort && (
                              <span
                                title={payment.utrNumber}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF3EC] border border-[#FFD9C4] text-[#FF5200] text-[10px] font-mono font-bold"
                              >
                                <ShieldCheck size={10} />
                                {utrShort}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount, Mode Selector (if due) & Action */}
                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                        <div className="tabular-nums lg:text-right mr-1">
                          {isPaid ? (
                            <span className="font-extrabold text-sm text-emerald-700">
                              {formatCurrency(paidCash)}
                            </span>
                          ) : isPartial ? (
                            <div className="flex items-baseline gap-1.5 lg:block">
                              <p className="font-extrabold text-sm text-[#FF5200]">
                                {formatCurrency(paidCash)}
                              </p>
                              <p className="text-[11px] font-semibold text-[#686B78]">
                                of {formatCurrency(payment.amount)}
                              </p>
                            </div>
                          ) : (
                            <span className="font-extrabold text-sm text-[#181A20]">
                              Due {formatCurrency(payment.amount)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!isPaid && (
                            <div className="inline-flex bg-[#F4F5F7] p-0.5 rounded-xl">
                              {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setSelectedModes((prev) => ({ ...prev, [payment.id]: m }))}
                                  className={cn(
                                    'px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors',
                                    currentMode === m ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]'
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
                            onClick={() => handleTogglePaid(payment)}
                            className={cn(
                              'h-9 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap',
                              isPaid
                                ? 'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            )}
                          >
                            {isUpdating ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : isPaid ? (
                              'Pending'
                            ) : payment.utrNumber ? (
                              'Verify Paid'
                            ) : (
                              'Mark Paid'
                            )}
                          </button>

                          {(isPaid || isPartial) && (
                            <button
                              type="button"
                              onClick={() => handleDownloadReceipt(payment)}
                              className="w-9 h-9 rounded-xl bg-[#F4F5F7] hover:bg-slate-200 text-[#181A20] flex items-center justify-center shrink-0 cursor-pointer"
                              title="Download Receipt PDF"
                              aria-label="Download Receipt PDF"
                            >
                              <FileText size={15} className="text-[#FF5200]" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleWhatsApp(payment)}
                            className="w-9 h-9 rounded-xl bg-[#25D366]/15 text-[#128C7E] hover:bg-[#25D366]/25 flex items-center justify-center shrink-0 cursor-pointer"
                            title={isPaid ? 'Share Receipt on WhatsApp' : 'Send WhatsApp'}
                          >
                            <MessageCircle size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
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
