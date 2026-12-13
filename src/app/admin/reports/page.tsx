'use client';

import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import PageWrapper from '@/components/layout/PageWrapper';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Loader2, Inbox } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { ChitFilterTabs } from '@/components/admin/ChitFilterTabs';

export default function ReportsPage() {
  const [groups, setGroups] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [auctions, setAuctions] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [gRes, cRes, aRes] = await Promise.all([
          fetch('/api/groups'),
          fetch('/api/admin/collections'),
          fetch('/api/admin/auctions'),
        ]);
        const gData = await gRes.json();
        const cData = await cRes.json();
        const aData = await aRes.json();
        if (gRes.ok && Array.isArray(gData)) {
          setGroups(gData);
          if (gData.length > 0) {
            setSelectedGroupId((prev) => (prev && gData.some((g: any) => g.id === prev) ? prev : gData[0].id));
          }
        }
        if (cRes.ok && Array.isArray(cData)) setPayments(cData);
        if (aRes.ok && Array.isArray(aData)) setAuctions(aData);
      } catch {
        toast.error('Failed to load report data');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const handleSelectGroup = (id: string) => {
    setSelectedGroupId(id);
    setSelectedMonth('ALL');
  };

  const activeMonths = useMemo(() => {
    if (!selectedGroupId) return [];
    const months = new Set<number>();
    payments.forEach((p) => {
      if (p.groupId === selectedGroupId && Number(p.month) > 0) months.add(Number(p.month));
    });
    return Array.from(months);
  }, [payments, selectedGroupId]);

  const analytics = useMemo(() => {
    const selectedGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];
    const scopedGroups = selectedGroup ? [selectedGroup] : [];
    const groupIds = new Set(scopedGroups.map((g) => g.id));
    const scopedPayments = payments.filter(
      (p) => groupIds.has(p.groupId) && (selectedMonth === 'ALL' || Number(p.month) === selectedMonth)
    );
    const scopedAuctions = auctions.filter(
      (a) => groupIds.has(a.groupId) && (selectedMonth === 'ALL' || Number(a.month) === selectedMonth)
    );

    const getPaidCash = (p: any) =>
      p.paidAmount !== null && p.paidAmount !== undefined
        ? Number(p.paidAmount) || 0
        : p.status === 'PAID'
          ? Number(p.amount) || 0
          : 0;

    const paidPayments = scopedPayments.filter((p) => p.status === 'PAID');
    const partialOrPending = scopedPayments.filter((p) => p.status === 'PENDING');
    const overduePayments = scopedPayments.filter((p) => p.status === 'OVERDUE');

    const totalCollected = scopedPayments.reduce((sum, p) => sum + getPaidCash(p), 0);
    const totalPendingAmount = scopedPayments.reduce(
      (sum, p) => sum + Math.max(0, (Number(p.amount) || 0) - getPaidCash(p)),
      0
    );
    const cashCollected = scopedPayments
      .filter((p) => p.paymentMode !== 'UPI' && p.paymentMode !== 'BANK')
      .reduce((sum, p) => sum + getPaidCash(p), 0);
    const upiBankCollected = totalCollected - cashCollected;

    const disbursedPayouts = scopedAuctions
      .filter((a) => a.payoutStatus === 'DISBURSED')
      .reduce((sum, a) => sum + (Number(a.prizeValue) || 0), 0);
    const netCashPosition = totalCollected - disbursedPayouts;
    const totalMembers = scopedGroups.reduce((sum, g) => sum + (g._count?.members ?? 0), 0);

    const totalCount = scopedPayments.length;
    const paidPct = totalCount > 0 ? Math.round((paidPayments.length / totalCount) * 100) : 0;
    const pendingPct = totalCount > 0 ? Math.round((partialOrPending.length / totalCount) * 100) : 0;
    const overduePct = totalCount > 0 ? Math.max(0, 100 - paidPct - pendingPct) : 0;

    const byMonthMap = new Map<number, number>();
    for (const p of scopedPayments) {
      const cash = getPaidCash(p);
      if (cash <= 0) continue;
      const m = Number(p.month) || 1;
      byMonthMap.set(m, (byMonthMap.get(m) || 0) + cash);
    }
    const monthlySeries = Array.from(byMonthMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([month, amount]) => ({ month: `M${month}`, amount }));

    const statusSeries = [
      { name: 'Paid', value: paidPct, count: paidPayments.length, color: '#16A34A' },
      { name: 'Pending', value: pendingPct, count: partialOrPending.length, color: '#FF5200' },
      { name: 'Overdue', value: overduePct, count: overduePayments.length, color: '#686B78' },
    ];

    return {
      scopedGroupsCount: scopedGroups.length,
      selectedGroupName: selectedGroup?.name || 'Chit',
      totalCollected,
      totalPendingAmount,
      cashCollected,
      upiBankCollected,
      disbursedPayouts,
      netCashPosition,
      totalMembers,
      paidPct,
      totalCount,
      monthlySeries,
      statusSeries,
    };
  }, [groups, payments, auctions, selectedGroupId, selectedMonth]);

  return (
    <AdminLayout>
      <PageWrapper>
        <div className="space-y-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
              Reports &amp; Settlement
            </h1>
            <p className="text-xs text-[#686B78] font-semibold mt-0.5">
              Live collections, Cash vs UPI split, and net balance after payouts
            </p>
          </div>

          <ChitFilterTabs
            groups={groups.map((g) => ({
              id: g.id,
              name: g.name,
              duration: Number(g.duration) || 1,
              currentMonth: Number(g.currentMonth) || 1,
            }))}
            selectedGroupId={selectedGroupId}
            onSelect={handleSelectGroup}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            includeAllMonths={true}
            allMonthsLabel="Full Cycle"
            activeMonths={activeMonths}
          />

          {isLoading ? (
            <div className="py-20 bg-white rounded-[22px] border border-[#ECEEF2] text-center">
              <Loader2 className="w-8 h-8 text-[#FF5200] animate-spin mx-auto mb-2" />
              <p className="text-xs font-bold text-[#686B78]">Calculating live metrics...</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Total Collected', value: formatCurrency(analytics.totalCollected), tone: 'text-emerald-700' },
                  { label: 'Pending Dues', value: formatCurrency(analytics.totalPendingAmount), tone: 'text-[#FF5200]' },
                  { label: 'Disbursed Payouts', value: formatCurrency(analytics.disbursedPayouts), tone: 'text-[#181A20]' },
                  { label: 'Net Cash Position', value: formatCurrency(analytics.netCashPosition), tone: analytics.netCashPosition >= 0 ? 'text-emerald-700' : 'text-rose-600' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white p-4 sm:p-5 rounded-[20px] border border-[#ECEEF2] shadow-xs">
                    <p className="text-[11px] font-bold text-[#686B78] mb-1">{stat.label}</p>
                    <h4 className={`text-lg sm:text-xl font-extrabold tabular-nums truncate ${stat.tone}`}>
                      {stat.value}
                    </h4>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-[20px] bg-white border border-[#ECEEF2] p-3.5 sm:p-4 text-center shadow-xs">
                <div className="pr-2">
                  <p className="text-[11px] font-bold text-[#686B78]">Cash Collected</p>
                  <p className="text-sm sm:text-base font-extrabold text-[#181A20] mt-0.5 tabular-nums">
                    {formatCurrency(analytics.cashCollected)}
                  </p>
                </div>
                <div className="px-2">
                  <p className="text-[11px] font-bold text-[#686B78]">UPI / Bank</p>
                  <p className="text-sm sm:text-base font-extrabold text-[#FF5200] mt-0.5 tabular-nums">
                    {formatCurrency(analytics.upiBankCollected)}
                  </p>
                </div>
                <div className="pl-2">
                  <p className="text-[11px] font-bold text-[#686B78]">Enrolled Chits</p>
                  <p className="text-sm sm:text-base font-extrabold text-[#181A20] mt-0.5 tabular-nums">
                    {analytics.totalMembers}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-white p-5 sm:p-6 rounded-[22px] border border-[#ECEEF2] shadow-xs">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="font-extrabold text-[#181A20]">Collection by Cycle Month</h3>
                    <span className="text-xs font-bold text-[#FF5200] bg-[#FFF3EC] px-3 py-1 rounded-full">
                      {selectedMonth === 'ALL' ? 'Full Cycle' : `Month ${selectedMonth}`}
                    </span>
                  </div>

                  {analytics.monthlySeries.length === 0 ? (
                    <div className="h-[260px] flex flex-col items-center justify-center text-center">
                      <Inbox size={26} className="text-slate-300 mb-2" />
                      <p className="text-sm font-extrabold text-[#181A20]">No paid collections yet</p>
                      <p className="text-xs text-[#686B78] mt-1">Monthly bars appear once payments are recorded.</p>
                    </div>
                  ) : (
                    <div className="h-[280px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.monthlySeries}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#686B78' }} />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 12, fill: '#686B78' }}
                            tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                          />
                          <Tooltip
                            formatter={(val: any) => [formatCurrency(Number(val) || 0), 'Collected']}
                            cursor={{ fill: 'rgba(255, 82, 0, 0.06)' }}
                            contentStyle={{ borderRadius: '14px', border: 'none', boxShadow: '0 10px 25px rgba(17,24,39,0.1)' }}
                          />
                          <Bar dataKey="amount" fill="#FF5200" radius={[8, 8, 0, 0]} barSize={38} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="bg-white p-5 sm:p-6 rounded-[22px] border border-[#ECEEF2] shadow-xs">
                  <h3 className="font-extrabold text-[#181A20] mb-4">Payment Status</h3>
                  {analytics.totalCount === 0 ? (
                    <div className="h-[240px] flex flex-col items-center justify-center text-center">
                      <p className="text-sm font-extrabold text-[#181A20]">No payment records</p>
                      <p className="text-xs text-[#686B78] mt-1">Status breakdown will appear here.</p>
                    </div>
                  ) : (
                    <>
                      <div className="h-[210px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={analytics.statusSeries.filter((s) => s.value > 0)}
                              cx="50%"
                              cy="50%"
                              innerRadius={56}
                              outerRadius={76}
                              paddingAngle={4}
                              dataKey="value"
                            >
                              {analytics.statusSeries
                                .filter((s) => s.value > 0)
                                .map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <p className="text-3xl font-extrabold text-[#181A20] tabular-nums">{analytics.paidPct}%</p>
                          <p className="text-[10px] font-extrabold text-emerald-700 uppercase">Paid</p>
                        </div>
                      </div>
                      <div className="mt-4 space-y-2.5">
                        {analytics.statusSeries.map((item) => (
                          <div key={item.name} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                              <span className="text-xs font-bold text-[#686B78]">
                                {item.name} ({item.count})
                              </span>
                            </div>
                            <span className="text-xs font-extrabold text-[#181A20] tabular-nums">{item.value}%</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </PageWrapper>
    </AdminLayout>
  );
}
