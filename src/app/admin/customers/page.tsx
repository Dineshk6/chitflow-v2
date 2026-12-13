'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import { formatCurrency, cn } from '@/lib/utils';
import {
  Search,
  Plus,
  Phone,
  Loader2,
  Users,
  X,
  MessageCircle,
  ChevronRight,
} from 'lucide-react';
import PageWrapper from '@/components/layout/PageWrapper';
import { toast } from 'sonner';
import AddCustomerModal from '@/components/admin/AddCustomerModal';
import { openWhatsApp } from '@/lib/whatsapp';
import { ChitFilterTabs, type ChitTabGroup } from '@/components/admin/ChitFilterTabs';

export default function CustomersPage() {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [groups, setGroups] = useState<ChitTabGroup[]>([]);
  const [groupMemberships, setGroupMemberships] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'DUE' | 'CLEAR'>('ALL');

  const fetchCustomersAndGroups = async () => {
    try {
      const gRes = await fetch('/api/groups');
      const gData = await gRes.json();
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
        } else {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    } catch {
      toast.error('Failed to load chit groups');
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomersAndGroups();
  }, []);

  useEffect(() => {
    if (!selectedGroupId) return;
    let cancelled = false;
    setIsLoading(true);
    fetch(`/api/admin/customers?groupId=${selectedGroupId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setGroupMemberships(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load members');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGroupId]);

  const handleSelectGroup = (id: string) => {
    setSelectedGroupId(id);
    setSelectedMonth('ALL');
  };

  const activeMonths = useMemo(() => {
    const months = new Set<number>();
    groupMemberships.forEach((m) => {
      (m.payments || []).forEach((p: any) => {
        if (Number(p.month) > 0) months.add(Number(p.month));
      });
    });
    return Array.from(months);
  }, [groupMemberships]);

  const activeRows = useMemo(() => {
    const selectedGroupName = groups.find((g) => g.id === selectedGroupId)?.name || 'Chit';
    return groupMemberships.map((m) => {
      if (selectedMonth === 'ALL') {
        const totalPaid = (m.payments || []).reduce((sum: number, p: any) => {
          if (p.paidAmount !== null && p.paidAmount !== undefined) return sum + (Number(p.paidAmount) || 0);
          return sum + (p.status === 'PAID' ? Number(p.amount) || 0 : 0);
        }, 0);
        return {
          id: m.membershipId || m.id,
          userId: m.id,
          name: m.name,
          email: m.email || '',
          mobile: m.phone || m.mobile || '',
          phone: m.phone || m.mobile || '',
          totalPaid,
          totalArrears: m.totalArrears || 0,
          liftedMonths: m.liftedMonths || [],
          _count: { memberships: 1 },
          groups: [{ id: selectedGroupId, name: selectedGroupName, chits: 1 }],
          groupNames: [selectedGroupName],
        };
      }

      const monthPayment = (m.payments || []).find((p: any) => Number(p.month) === selectedMonth);
      const dueAmt = Number(monthPayment?.amount) || 0;
      const paidAmt =
        monthPayment?.paidAmount !== null && monthPayment?.paidAmount !== undefined
          ? Number(monthPayment.paidAmount) || 0
          : monthPayment?.status === 'PAID'
            ? dueAmt
            : 0;
      const monthBalance = monthPayment?.status === 'PAID' ? 0 : Math.max(0, dueAmt - paidAmt);

      return {
        id: m.membershipId || m.id,
        userId: m.id,
        name: m.name,
        email: m.email || '',
        mobile: m.phone || m.mobile || '',
        phone: m.phone || m.mobile || '',
        totalPaid: paidAmt,
        totalArrears: monthBalance,
        liftedMonths: m.liftedMonths || [],
        monthStatus: monthPayment?.status || 'PENDING',
        _count: { memberships: 1 },
        groups: [{ id: selectedGroupId, name: selectedGroupName, chits: 1 }],
        groupNames: [selectedGroupName],
      };
    });
  }, [selectedGroupId, selectedMonth, groupMemberships, groups]);

  const totals = useMemo(() => {
    let paid = 0;
    let arrears = 0;
    for (const c of activeRows) {
      paid += Number(c.totalPaid) || 0;
      arrears += Number(c.totalArrears) || 0;
    }
    return { paid, arrears, count: activeRows.length };
  }, [activeRows]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRows.filter((c) => {
      const due = Number(c.totalArrears) || 0;
      if (filterMode === 'DUE' && due <= 0) return false;
      if (filterMode === 'CLEAR' && due > 0) return false;

      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.mobile && c.mobile.includes(searchQuery)) ||
        (c.phone && c.phone.includes(searchQuery)) ||
        (c.groupNames || []).some((g: string) => g.toLowerCase().includes(q))
      );
    });
  }, [activeRows, searchQuery, filterMode]);

  const sendWhatsAppSummary = (customer: any) => {
    const phone = customer.mobile || customer.phone;
    if (!phone) {
      toast.error('No mobile number saved for this member');
      return;
    }
    const groupsText =
      (customer.groups || []).map((g: any) => g.name).join(', ') || 'ChitFlow';
    const lines = [
      `Hi *${customer.name}*,`,
      ``,
      `*Active Chits (${customer._count?.memberships || 1}):* ${groupsText}`,
      `*Total Paid:* ${formatCurrency(customer.totalPaid || 0)}`,
    ];
    if ((customer.totalArrears || 0) > 0) {
      lines.push(`*Pending Balance:* ${formatCurrency(customer.totalArrears)}`);
    } else {
      lines.push(`*Status:* All caught up ✅`);
    }
    lines.push(``, `Passbook: ${window.location.origin}/auth/member/login`);
    openWhatsApp(phone, lines.join('\n'));
  };

  return (
    <AdminLayout>
      <PageWrapper>
        <div className="space-y-4">
          {/* Compact Top Action Bar */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
                Member Directory
              </h1>
              <p className="text-xs text-[#686B78] font-semibold mt-0.5">
                {activeRows.length} {activeRows.length === 1 ? 'member' : 'members'}
                {selectedMonth === 'ALL' ? ' · full chit summary' : ` · Month ${selectedMonth}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="h-10 px-4 rounded-full bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shadow-[#FF5200]/20 shrink-0 cursor-pointer"
            >
              <Plus size={16} />
              Add Member
            </button>
          </div>

          {/* Chit-Wise & Month Tabs */}
          <ChitFilterTabs
            groups={groups}
            selectedGroupId={selectedGroupId}
            onSelect={handleSelectGroup}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            includeAllMonths={true}
            allMonthsLabel="Full Chit"
            activeMonths={activeMonths}
          />

          {/* Slim Single-Card Financial Strip */}
          {!isLoading && activeRows.length > 0 && (
            <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-[20px] bg-white border border-[#ECEEF2] p-3.5 sm:p-4 text-center shadow-xs">
              <div className="pr-2">
                <p className="text-[11px] font-bold text-[#686B78]">Members</p>
                <p className="text-sm sm:text-base font-extrabold text-[#181A20] mt-0.5 tabular-nums">
                  {totals.count}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[11px] font-bold text-[#686B78]">Total Paid</p>
                <p className="text-sm sm:text-base font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                  {formatCurrency(totals.paid)}
                </p>
              </div>
              <div className="pl-2">
                <p className="text-[11px] font-bold text-[#686B78]">Pending Dues</p>
                <p className="text-sm sm:text-base font-extrabold text-[#FF5200] mt-0.5 tabular-nums">
                  {formatCurrency(totals.arrears)}
                </p>
              </div>
            </div>
          )}

          {/* Search & Filter Strip */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={16} />
              <input
                type="text"
                placeholder="Search name, phone, or group..."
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

            <div className="inline-flex bg-white border border-[#ECEEF2] p-1 rounded-2xl shadow-xs self-start sm:self-auto">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'DUE', label: 'With Dues' },
                { id: 'CLEAR', label: 'No Dues' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id as any)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                    filterMode === tab.id
                      ? 'bg-[#FF5200] text-white'
                      : 'text-[#686B78] hover:text-[#181A20]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Unified Clean Directory Card List */}
          <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] overflow-hidden">
            {isLoading ? (
              <div className="py-16 text-center">
                <Loader2 className="w-7 h-7 text-[#FF5200] animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-[#686B78]">Loading directory...</p>
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mx-auto mb-3">
                  <Users size={22} />
                </div>
                <p className="text-sm font-extrabold text-[#181A20]">No members found</p>
                <p className="text-xs text-[#686B78] mt-1">
                  {searchQuery || filterMode !== 'ALL'
                    ? 'Try clearing your search or filter.'
                    : 'Tap "Add Member" to enroll your first participant.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredCustomers.map((customer) => {
                  const phone = customer.mobile || customer.phone || '';
                  const arrears = Number(customer.totalArrears) || 0;
                  const paid = Number(customer.totalPaid) || 0;
                  const primaryGroup = customer.groups?.[0];

                  return (
                    <div
                      key={customer.id}
                      className="px-4 sm:px-5 py-3.5 hover:bg-[#F8F9FB] transition-colors flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => primaryGroup && router.push(`/admin/groups/${primaryGroup.id}`)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center font-extrabold text-sm shrink-0">
                          {(customer.name || 'M').charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-extrabold text-[#181A20] truncate">
                              {customer.name}
                            </p>
                            {arrears > 0 && (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-[#FFF3EC] text-[#FF5200] text-[10px] font-extrabold shrink-0">
                                {formatCurrency(arrears)} due
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#686B78] font-semibold truncate mt-0.5">
                            {phone || 'No phone'}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="hidden sm:block text-right mr-2 tabular-nums">
                          <p className="text-xs font-extrabold text-[#181A20]">
                            {formatCurrency(paid)} paid
                          </p>
                          <p className="text-[10px] font-semibold text-[#686B78]">
                            {selectedMonth === 'ALL' ? 'Full chit' : `Month ${selectedMonth}`}
                          </p>
                        </div>

                        {phone && (
                          <a
                            href={`tel:${phone}`}
                            className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#181A20] flex items-center justify-center transition-colors"
                            title={`Call ${phone}`}
                          >
                            <Phone size={14} />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => sendWhatsAppSummary(customer)}
                          className="w-9 h-9 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#128C7E] flex items-center justify-center transition-colors cursor-pointer"
                          title="Send WhatsApp Summary"
                        >
                          <MessageCircle size={15} />
                        </button>

                        {primaryGroup && (
                          <button
                            type="button"
                            onClick={() => router.push(`/admin/groups/${primaryGroup.id}`)}
                            className="w-8 h-8 rounded-full text-[#686B78] hover:text-[#FF5200] hover:bg-[#FFF3EC] flex items-center justify-center transition-colors cursor-pointer"
                            title="Open Group"
                          >
                            <ChevronRight size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PageWrapper>

      <AddCustomerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          toast.success('Member added to group!');
          fetchCustomersAndGroups();
        }}
      />
    </AdminLayout>
  );
}
