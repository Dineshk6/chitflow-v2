'use client';
import { useState, useEffect } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import { formatCurrency, cn } from '@/lib/utils';
import {
  generateChitSchedule,
  suggestVariation2StartBid,
  suggestVariation2MonthlyContribution
} from '@/lib/chitCalculations';
import {
  Plus,
  Users,
  Trophy,
  Wallet,
  Info,
  Clock,
  CheckCircle2,
  Loader2,
  Calendar,
  IndianRupee,
  TrendingUp,
  Download,
  MessageCircle,
  Send,
  Pencil,
  Trash2,
  Copy,
  X,
  ArrowLeft,
  Phone,
  Grid3X3
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import PageWrapper from '@/components/layout/PageWrapper';
import { jsPDF } from 'jspdf';
import { useSession } from 'next-auth/react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { AdminMetricCard } from '@/components/admin/AdminStatCard';
import { PaymentsTableSkeleton } from '@/components/ui/Skeleton';

import MemberSelectorModal from '@/components/admin/MemberSelectorModal';
import { useParams, useRouter } from 'next/navigation';
import { buildMemberWelcomeWhatsAppMessage, buildPaymentStatusWhatsAppMessage, buildUnpaidQueueItems, openWhatsApp } from '@/lib/whatsapp';
import { arrearsIntoMonth, baseInstallment } from '@/lib/arrears';
import SchemePdfModal from '@/components/admin/SchemePdfModal';
import UnpaidQueueModal from '@/components/admin/UnpaidQueueModal';
import ChitMatrixModal from '@/components/admin/ChitMatrixModal';

export default function GroupDetailsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useParams();
  const groupId = params.id as string;

  const [activeTab, setActiveTab] = useState('overview');
  const [group, setGroup] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Group Edit States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editCalculationType, setEditCalculationType] = useState<'VARIATION_1' | 'VARIATION_2'>('VARIATION_1');
  const [editTotalAmount, setEditTotalAmount] = useState(0);
  const [editMembersLimit, setEditMembersLimit] = useState(0);
  const [editMonthlyContribution, setEditMonthlyContribution] = useState(0);
  const [editLiftedContribution, setEditLiftedContribution] = useState(0);
  const [editStartBid, setEditStartBid] = useState(0);
  const [editCommissionPct, setEditCommissionPct] = useState(5.0);
  const [editDueDay, setEditDueDay] = useState<string>('');
  const [isUpdatingGroup, setIsUpdatingGroup] = useState(false);

  // Auction States
  const [currentAuction, setCurrentAuction] = useState<any>(null);
  const [isUpdatingAuction, setIsUpdatingAuction] = useState(false);
  const [showMobileTools, setShowMobileTools] = useState(false);
  const [paymentModes, setPaymentModes] = useState<{ [memberKey: string]: 'CASH' | 'UPI' | 'BANK' }>({});
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isMatrixOpen, setIsMatrixOpen] = useState(false);

  // Member States
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [schemePdfGroup, setSchemePdfGroup] = useState<any | null>(null);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [approvingMemberId, setApprovingMemberId] = useState<string | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');

  const [editMemberNameModal, setEditMemberNameModal] = useState<{
    isOpen: boolean;
    membershipId: string;
    name: string;
  }>({
    isOpen: false,
    membershipId: '',
    name: '',
  });
  const [isUpdatingMemberName, setIsUpdatingMemberName] = useState(false);

  // Payment Tracking States
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [isReminding, setIsReminding] = useState(false);
  const [customAmounts, setCustomAmounts] = useState<{ [memberKey: string]: string }>({});
  const [paidAmounts, setPaidAmounts] = useState<{ [memberKey: string]: string }>({});
  const [liftAmountInput, setLiftAmountInput] = useState<string>('');
  const [selectedWinnerId, setSelectedWinnerId] = useState<string>('none');
  const [isApplyingDividend, setIsApplyingDividend] = useState(false);
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [winnerMessageModal, setWinnerMessageModal] = useState<{ isOpen: boolean, winner: any, text: string } | null>(null);
  const [memberWelcomeModal, setMemberWelcomeModal] = useState<{ isOpen: boolean; member: { name: string; phone: string }; text: string } | null>(null);

  const [isEditInitialized, setIsEditInitialized] = useState(false);

  useEffect(() => {
    if (groupId) {
      fetchGroupDetails();
      fetchGroupMembers(groupId);
    }
  }, [groupId]);

  useEffect(() => {
    if (isEditModalOpen) {
      if (!isEditInitialized) {
        setIsEditInitialized(true);
        return;
      }
      if (editCalculationType === 'VARIATION_1') {
        const regular = Math.round(editTotalAmount / editMembersLimit);
        setEditMonthlyContribution(regular);
        setEditLiftedContribution(regular + Math.round(editTotalAmount / 100));
      } else {
        const C = Math.round((editTotalAmount * 0.81) / editMembersLimit);
        setEditMonthlyContribution(C);
        const suggestedBid = suggestVariation2StartBid(editTotalAmount, editMembersLimit, C, editCommissionPct);
        setEditStartBid(suggestedBid);
      }
    } else {
      setIsEditInitialized(false);
    }
  }, [editCalculationType, isEditModalOpen]);

  const getMemberArrears = (member: any, forMonth: number): number =>
    arrearsIntoMonth(member?.payments, forMonth, member?.arrearsByMonth, member?.totalArrears);

  // Sync custom amounts and paid amounts on month/member change
  useEffect(() => {
    if (group && members.length > 0) {
      const amounts: { [memberKey: string]: string } = {};
      const paid: { [memberKey: string]: string } = {};
      const modes: { [memberKey: string]: 'CASH' | 'UPI' | 'BANK' } = {};
      members.forEach(m => {
        const memberKey = m.membershipId || m.id;
        const payment = m.payments?.find((p: any) => p.month === selectedMonth);
        const hasWonBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
        const baseDue = baseInstallment(group, hasWonBefore);
        const arrears = getMemberArrears(m, selectedMonth);
        const computedDue = baseDue + arrears;
        const due = payment?.paidAmount != null
          ? payment.amount
          : Math.max(payment?.amount || 0, computedDue);
        amounts[memberKey] = due.toString();
        // paidAmount from DB, or empty string if not yet set
        paid[memberKey] = payment?.paidAmount != null ? payment.paidAmount.toString() : '';
        modes[memberKey] = payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH';
      });
      setCustomAmounts(amounts);
      setPaidAmounts(paid);
      setPaymentModes(modes);

      const currentWinner = members.find(m => m.liftedMonths?.includes(selectedMonth));
      if (currentWinner) {
        setSelectedWinnerId(currentWinner.membershipId || currentWinner.id);
        const liftDetails = currentWinner.lifts?.find((l: any) => l.month === selectedMonth);
        setLiftAmountInput(liftDetails?.prizeValue ? liftDetails.prizeValue.toString() : '');
      } else {
        setSelectedWinnerId('none');
        setLiftAmountInput('');
      }
    }
  }, [selectedMonth, members, group]);


  // ========================== API CALLS ==========================

  const fetchGroupDetails = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}`);
      const data = await res.json();
      if (res.ok) {
        setGroup(data);
        const auction = data.auctions?.find((a: any) => a.status === 'OPEN' || a.status === 'UPCOMING');
        setCurrentAuction(auction);
      }
    } catch (error) {
      toast.error("Failed to fetch group details");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchGroupMembers = async (id: string) => {
    setIsLoadingMembers(true);
    try {
      const res = await fetch(`/api/admin/customers?groupId=${id}`);
      const data = await res.json();
      setMembers(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Failed to load group members");
    } finally {
      setIsLoadingMembers(false);
    }
  };

  const handleUpdateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingGroup(true);
    const target = e.target as any;
    try {
      const res = await fetch(`/api/groups/${groupId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: target.name.value,
          totalAmount: parseFloat(target.totalAmount.value),
          membersLimit: parseInt(target.membersLimit.value),
          monthlyContribution: parseFloat(target.monthlyContribution.value),
          liftedContribution: target.liftedContribution ? (target.liftedContribution.value ? parseFloat(target.liftedContribution.value) : null) : null,
          calculationType: editCalculationType,
          startBid: target.startBid ? (target.startBid.value ? parseFloat(target.startBid.value) : null) : null,
          commissionPct: parseFloat(target.commissionPct.value),
          dueDay: editDueDay ? parseInt(editDueDay, 10) : null,
        }),
      });
      if (res.ok) {
        toast.success("Group updated successfully!");
        setIsEditModalOpen(false);
        fetchGroupDetails();
      } else {
        toast.error("Failed to update group");
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsUpdatingGroup(false);
    }
  };

  const handleUpdateMemberName = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingMemberName(true);
    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          membershipId: editMemberNameModal.membershipId,
          name: editMemberNameModal.name,
        }),
      });
      if (res.ok) {
        toast.success("Member name updated successfully!");
        setEditMemberNameModal({ isOpen: false, membershipId: '', name: '' });
        fetchGroupDetails();
        fetchGroupMembers(groupId);
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsUpdatingMemberName(false);
    }
  };

  const handleAddMember = async (userId: string, chitCount: number = 1) => {
    setIsAddingMember(true);
    try {
      const res = await fetch('/api/admin/groups/add-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId, userId, chitCount }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Member added to group!");
        setIsMemberModalOpen(false);
        fetchGroupDetails();
        fetchGroupMembers(groupId);

        const memberPhone = data.user?.phone;
        if (memberPhone) {
          const text = buildMemberWelcomeWhatsAppMessage({
            memberName: data.user?.name || 'Member',
            memberPhone,
            groupName: data.group?.name || group?.name || 'Chit Group',
            chitCount: data.chitCount || chitCount,
            monthlyContribution: data.group?.monthlyContribution ?? group?.monthlyContribution,
            liftedContribution: data.group?.liftedContribution ?? group?.liftedContribution,
            duration: data.group?.duration ?? group?.duration,
            totalAmount: data.group?.totalAmount ?? group?.totalAmount,
            membersLimit: data.group?.membersLimit ?? group?.membersLimit,
            startDate: data.group?.startDate ?? group?.startDate,
            groupStatus: data.group?.status ?? group?.status,
            currentMonth: data.group?.currentMonth ?? group?.currentMonth,
            agentName: session?.user?.name,
            loginUrl: `${window.location.origin}/auth/member/login`,
          });
          setMemberWelcomeModal({
            isOpen: true,
            member: { name: data.user?.name || 'Member', phone: memberPhone },
            text,
          });
        }
      } else {
        toast.error(data.error || "Failed to add member");
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMember = async (userId: string, memberName: string, membershipId?: string) => {
    if (!confirm(`Remove ${memberName} from this group?`)) return;
    try {
      const url = membershipId
        ? `/api/admin/customers?membershipId=${membershipId}&groupId=${groupId}`
        : `/api/admin/customers?userId=${userId}&groupId=${groupId}`;
      const res = await fetch(url, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success(`${memberName} removed from group.`);
        fetchGroupDetails();
        fetchGroupMembers(groupId);
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to remove member');
      }
    } catch (error) {
      toast.error('Connection error');
    }
  };

  const handleApproveMember = async (membershipId: string) => {
    setApprovingMemberId(membershipId);
    try {
      const res = await fetch('/api/admin/members/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ membershipId }),
      });
      if (res.ok) {
        toast.success("Member approved!");
        fetchGroupDetails();
        fetchGroupMembers(groupId);
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setApprovingMemberId(null);
    }
  };

  const getNextAuctionMonth = () => {
    const duration = Math.max(1, Number(group?.duration) || 1);
    const wonMonths = new Set(
      (group?.auctions || [])
        .filter((a: any) => Boolean(a.winnerId))
        .map((a: any) => Number(a.month))
    );
    const preferred = Number(selectedMonth) || Number(group?.currentMonth) || 1;
    if (!wonMonths.has(preferred)) return preferred;
    for (let m = 1; m <= duration; m++) {
      if (!wonMonths.has(m)) return m;
    }
    return preferred;
  };

  const handleScheduleAuction = async () => {
    const targetMonth = getNextAuctionMonth();
    try {
      const res = await fetch('/api/admin/auctions/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId,
          month: targetMonth,
          prizeValue: group.totalAmount
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Month ${targetMonth} auction scheduled!`);
        fetchGroupDetails();
      } else {
        toast.error(data.error || 'Failed to schedule auction');
      }
    } catch {
      toast.error("Something went wrong");
    }
  };

  const handleAuctionStatus = async (status: string, winnerId?: string) => {
    if (!currentAuction) return;
    setIsUpdatingAuction(true);
    try {
      const res = await fetch('/api/admin/auctions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auctionId: currentAuction.id,
          status,
          ...(winnerId ? { winnerId } : {}),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(winnerId ? 'Auction winner finalized!' : `Auction is now ${status}`);
        fetchGroupDetails();
        if (winnerId && group?.id) {
          fetchGroupMembers(group.id);
        }
      } else {
        toast.error(data.error || 'Failed to update auction');
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsUpdatingAuction(false);
    }
  };

  // ========================== PAYMENTS TRACKER API ==========================

  const handleWinnerAndDividendChange = async (winnerId: string, liftAmount: number) => {
    if (!group) return;
    if (isNaN(liftAmount) || liftAmount <= 0) {
      toast.error("Please enter a valid lift amount first.");
      return;
    }

    // 1. Trigger WhatsApp notification modal optimistically
    if (winnerId !== 'none') {
      const winner = members.find((m) => (m.membershipId || m.id) === winnerId);
      if (winner) {
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const now = new Date();
        const hasChanged = group.liftedContribution && group.liftedContribution !== group.monthlyContribution;
        const nextMonthDue = hasChanged ? group.liftedContribution : group.monthlyContribution;
        const agentName = session?.user?.name ? `\n\nRegards,\n*${session.user.name}*` : '';
        const text = `*ChitFlow Winner Announcement* 🏆\n\nDear *${winner.name}*,\n\nCongratulations! 🎉 You have successfully lifted the chit for *Month ${selectedMonth} of ${group.duration}* (${monthNames[now.getMonth()]} ${now.getFullYear()}) in the group *"${group.name}"* with a bid value of *₹${liftAmount.toLocaleString('en-IN')}*.\n\nKindly note that your monthly contribution from next month onwards will be *₹${nextMonthDue.toLocaleString('en-IN')}*. We appreciate your continued association and timely payments. 🙏${agentName}`;
        setWinnerMessageModal({ isOpen: true, winner, text });
      }
    }

    setSelectedWinnerId(winnerId);
    setIsApplyingDividend(true);

    try {
      // Update Winner
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: group.id,
          month: selectedMonth,
          winnerId,
          prizeValue: winnerId === 'none' ? 0 : liftAmount,
          winningBid: 0,
          dividend: 0,
        }),
      });
      if (!res.ok) throw new Error('Failed to update winner');

      // Update Member Payments Dynamically
      const batchPayments = members.map(m => {
        const payment = m.payments?.find((p: any) => p.month === selectedMonth);
        const isCurrentWinner = winnerId !== 'none' && (m.membershipId || m.id) === winnerId;
        const hasWonBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
        const baseDue = (isCurrentWinner || hasWonBefore)
          ? (group.liftedContribution || group.monthlyContribution)
          : group.monthlyContribution;
        const carried = arrearsIntoMonth(m.payments, selectedMonth, m.arrearsByMonth, m.totalArrears);
        const dueAmount = baseDue + carried;

        return {
          userId: m.id,
          membershipId: m.membershipId || null,
          amount: dueAmount,
          status: payment?.status || 'PENDING'
        };
      });

      if (batchPayments.length > 0) {
        const batchRes = await fetch('/api/admin/customers', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            groupId: group.id,
            month: selectedMonth,
            payments: batchPayments
          })
        });

        if (!batchRes.ok) toast.error("Failed to update member dues.");
        else toast.success(winnerId !== 'none' ? "Winner set & Dues applied!" : "Winner cleared & Dues reset!");
      }

      fetchGroupMembers(group.id);
    } catch (error: any) {
      toast.error(error.message || 'Connection error');
    } finally {
      setIsApplyingDividend(false);
    }
  };

  const handleTogglePaymentStatus = async (userId: string, currentStatus: string, membershipId?: string) => {
    const nextStatus = currentStatus === 'PAID' ? 'PENDING' : 'PAID';
    const memberKey = membershipId || userId;
    const amountVal = parseFloat(customAmounts[memberKey]) || group.monthlyContribution;
    // When marking PAID: set paidAmount = full due (no shortfall). When marking PENDING: clear paidAmount.
    const paidAmountVal = nextStatus === 'PAID' ? amountVal : null;
    const modeVal = paymentModes[memberKey] || 'CASH';

    // Optimistic Update
    setMembers(prev => prev.map(m => {
      if (membershipId ? m.membershipId === membershipId : m.id === userId) {
        const existingPayment = m.payments.find((p: any) => p.month === selectedMonth);
        const otherPayments = m.payments.filter((p: any) => p.month !== selectedMonth);
        return {
          ...m,
          payments: [...otherPayments, { ...existingPayment, month: selectedMonth, status: nextStatus, amount: amountVal, paidAmount: paidAmountVal, paymentMode: modeVal }]
        };
      }
      return m;
    }));
    if (nextStatus === 'PAID') {
      setPaidAmounts(prev => ({ ...prev, [memberKey]: amountVal.toString() }));
    } else {
      setPaidAmounts(prev => ({ ...prev, [memberKey]: '' }));
    }

    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          membershipId,
          groupId: group.id,
          month: selectedMonth,
          status: nextStatus,
          amount: amountVal,
          paidAmount: paidAmountVal,
          paymentMode: modeVal
        })
      });
      if (!res.ok) {
        toast.error("Failed to update status on server");
        fetchGroupMembers(group.id);
      }
    } catch (err) {
      toast.error("Connection error");
      fetchGroupMembers(group.id);
    }
  };

  const handleSavePaidAmount = async (userId: string, membershipId?: string) => {
    const memberKey = membershipId || userId;
    const paidVal = paidAmounts[memberKey];
    // If field is blank, do nothing
    if (paidVal === '' || paidVal === undefined) return;
    const paidNum = parseFloat(paidVal);
    if (isNaN(paidNum) || paidNum < 0) return;

    const amountVal = parseFloat(customAmounts[memberKey]) || group.monthlyContribution;
    const currentMember = members.find(m => membershipId ? m.membershipId === membershipId : m.id === userId);
    const payment = currentMember?.payments?.find((p: any) => p.month === selectedMonth);
    // Determine status: fully paid or partial (treat partial as PAID too, arrears will carry forward)
    const statusVal = paidNum + 0.001 >= amountVal ? 'PAID' : 'PENDING';
    const modeVal = paymentModes[memberKey] || 'CASH';

    // Optimistic update on member
    setMembers(prev => prev.map(m => {
      if (membershipId ? m.membershipId === membershipId : m.id === userId) {
        const existingPayment = (m.payments || []).find((p: any) => p.month === selectedMonth);
        const otherPayments = (m.payments || []).filter((p: any) => p.month !== selectedMonth);
        return {
          ...m,
          payments: [...otherPayments, { ...existingPayment, month: selectedMonth, status: statusVal, amount: amountVal, paidAmount: paidNum, paymentMode: modeVal }],
          totalArrears: Math.max(0, (m.totalArrears || 0) + (amountVal - paidNum))
        };
      }
      return m;
    }));

    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          membershipId,
          groupId: group.id,
          month: selectedMonth,
          status: statusVal,
          amount: amountVal,
          paidAmount: paidNum,
          paymentMode: modeVal
        })
      });
      if (res.ok) {
        const shortfall = amountVal - paidNum;
        if (shortfall > 0) {
          toast.success(`Partial payment saved. ₹${shortfall.toLocaleString('en-IN')} carried to next month.`);
        } else {
          toast.success('Payment recorded!');
        }
        fetchGroupMembers(group.id);
      } else {
        toast.error('Failed to save paid amount');
        fetchGroupMembers(group.id);
      }
    } catch (err) {
      toast.error('Connection error');
      fetchGroupMembers(group.id);
    }
  };

  const handleSaveCustomAmount = async (userId: string, membershipId?: string) => {
    const memberKey = membershipId || userId;
    const enteredVal = parseFloat(customAmounts[memberKey]);
    if (isNaN(enteredVal) || enteredVal <= 0) return;

    const currentMember = members.find(m => membershipId ? m.membershipId === membershipId : m.id === userId);
    const payment = currentMember?.payments?.find((p: any) => p.month === selectedMonth);
    const statusVal = payment?.status || 'PENDING';

    // Compute what the total due SHOULD be for this member this month
    const hasWonBefore = currentMember?.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
    const baseDue = hasWonBefore
      ? (group.liftedContribution || group.monthlyContribution)
      : group.monthlyContribution;
    const prevArrears = getMemberArrears(currentMember, selectedMonth);
    const expectedTotalDue = baseDue + prevArrears;

    // If agent entered LESS than the expected due, treat as a partial payment:
    // keep amount = expectedTotalDue, set paidAmount = enteredVal (shortfall carries forward)
    const isPartialPayment = enteredVal < expectedTotalDue;
    const amountToSave = isPartialPayment ? expectedTotalDue : enteredVal;
    const paidAmountToSave = isPartialPayment ? enteredVal : undefined;

    // Restore Total Due field to show the correct expectedTotalDue, not the entered partial
    if (isPartialPayment) {
      setCustomAmounts(prev => ({ ...prev, [memberKey]: expectedTotalDue.toString() }));
      setPaidAmounts(prev => ({ ...prev, [memberKey]: enteredVal.toString() }));
    }

    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          membershipId,
          groupId: group.id,
          month: selectedMonth,
          status: statusVal,
          amount: amountToSave,
          ...(paidAmountToSave !== undefined ? { paidAmount: paidAmountToSave } : {})
        })
      });
      if (res.ok) {
        if (isPartialPayment) {
          const shortfall = expectedTotalDue - enteredVal;
          toast.success(`Partial payment saved. ₹${shortfall.toLocaleString('en-IN')} carried to next month.`);
        } else {
          toast.success('Due amount updated!');
        }
        fetchGroupMembers(group.id);
      } else {
        toast.error('Connection error');
      }
    } catch (err) {
      toast.error('Connection error');
    }
  };

  // ========================== UTILITIES ==========================

  const filteredMembers = members.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(memberSearchQuery.toLowerCase()) || m.phone.includes(memberSearchQuery);
    if (!matchesSearch) return false;
    if (paymentFilter === 'ALL') return true;
    const payment = m.payments?.find((p: any) => p.month === selectedMonth);
    const isPaid = payment?.status === 'PAID';
    if (paymentFilter === 'PAID' && isPaid) return true;
    if (paymentFilter === 'PENDING' && !isPaid) return true;
    return false;
  });

  const paymentStats = (() => {
    let paidCount = 0;
    let totalCollected = 0;
    members.forEach(m => {
      const payment = m.payments?.find((p: any) => p.month === selectedMonth);
      const isPaid = payment?.status === 'PAID';
      if (isPaid) {
        paidCount++;
      }
      if (payment?.paidAmount !== null && payment?.paidAmount !== undefined) {
        totalCollected += Number(payment.paidAmount) || 0;
      } else if (isPaid) {
        totalCollected += Number(payment.amount) || group?.monthlyContribution || 0;
      }
    });
    return {
      totalMembers: members.length,
      paidCount,
      pendingCount: members.length - paidCount,
      totalCollected
    };
  })();

  const downloadGroupSchedulePDF = (group: any) => {
    setSchemePdfGroup(group);
  };

  const exportToCSV = () => {
    if (!group) return;
    const headers = ['Member Name', 'Phone', 'Chit Lifted', 'Monthly Due', 'Payment Status', 'Cycle'];
    const rows = filteredMembers.map(m => {
      const payment = m.payments?.find((p: any) => p.month === selectedMonth);
      const isPaid = payment?.status === 'PAID';
      const memberKey = m.membershipId || m.id;
      const carriedIn = getMemberArrears(m, selectedMonth);
      const liftedBefore = m.liftedMonths && m.liftedMonths.some((month: number) => month < selectedMonth);
      const dueAmount = parseFloat(customAmounts[memberKey]) || payment?.amount || (baseInstallment(group, !!liftedBefore) + carriedIn);
      const isWinner = selectedWinnerId === m.id || selectedWinnerId === m.membershipId;
      const hasWonBefore = liftedBefore;
      const liftStatus = isWinner ? 'Winner this month' : hasWonBefore ? 'Lifted previously' : 'Not lifted';
      return [m.name, m.phone, liftStatus, dueAmount, isPaid ? 'PAID' : 'PENDING', `Month ${selectedMonth}`];
    });
    const csvContent = [headers.join(','), ...rows.map(r => r.map(cell => `"${cell}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${group.name}_Month_${selectedMonth}_Ledger.csv`;
    link.click();
  };

  const sendWhatsAppStatusMessage = (member: any) => {
    const phone = member.phone || member.mobile;
    if (!phone) {
      toast.error('No phone number for this member');
      return;
    }
    const memberKey = member.membershipId || member.id;
    const payment = member.payments?.find((p: any) => p.month === selectedMonth);
    const isPaid = payment?.status === 'PAID';
    const carriedIn = getMemberArrears(member, selectedMonth);
    const liftedBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
    const baseDue = baseInstallment(group, !!liftedBefore);
    const totalDue = parseFloat(customAmounts[memberKey]) || payment?.amount || (baseDue + carriedIn);
    const typedPaid = paidAmounts[memberKey];
    const paidAmt = typedPaid !== undefined && typedPaid !== ''
      ? parseFloat(typedPaid)
      : (payment?.paidAmount ?? null);
    const liftedByNext = member.liftedMonths?.some((wonMonth: number) => wonMonth <= selectedMonth);
    const nextMonthBaseDue = baseInstallment(group, !!liftedByNext);
    const dashboardUrl = `${window.location.origin}/auth/member/login`;

    const text = buildPaymentStatusWhatsAppMessage({
      memberName: member.name,
      groupName: group?.name || 'Chit Group',
      month: selectedMonth,
      totalMonths: group?.duration,
      baseDue,
      carriedIn,
      totalDue,
      paidAmount: paidAmt,
      isPaid,
      nextMonthBaseDue,
      payments: member.payments || [],
      dashboardUrl,
    });

    openWhatsApp(phone, text);
  };

  const openMemberWhatsApp = (member: any) => {
    const phone = member.phone || member.mobile;
    if (!phone) {
      toast.error('No phone number for this member');
      return;
    }
    const userChits = members.filter((m: any) => m.id === member.id).length || 1;
    const text = buildMemberWelcomeWhatsAppMessage({
      memberName: member.name,
      memberPhone: phone,
      groupName: group?.name || 'Chit Group',
      chitCount: userChits,
      monthlyContribution: group?.monthlyContribution,
      liftedContribution: group?.liftedContribution,
      duration: group?.duration,
      totalAmount: group?.totalAmount,
      membersLimit: group?.membersLimit,
      startDate: group?.startDate,
      groupStatus: group?.status,
      currentMonth: group?.currentMonth,
      agentName: session?.user?.name,
      loginUrl: `${window.location.origin}/auth/member/login`,
    });
    setMemberWelcomeModal({
      isOpen: true,
      member: { name: member.name, phone },
      text,
    });
  };

  // ========================== RENDERING ==========================

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center h-96">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
          <p className="text-slate-500 font-medium">Loading group data...</p>
        </div>
      </AdminLayout>
    );
  }

  if (!group) return <AdminLayout><div className="text-center py-20 text-slate-500">Group not found</div></AdminLayout>;

  const scheduleData = generateChitSchedule({
    calculationType: group.calculationType || 'VARIATION_1',
    totalAmount: group.totalAmount,
    duration: group.duration,
    monthlyContribution: group.monthlyContribution,
    liftedContribution: group.liftedContribution,
    startBid: group.startBid,
    startDate: group.startDate,
    commissionPct: group.commissionPct || 5.0,
    manualSchedule: group.manualSchedule || null,
  });

  return (
    <AdminLayout>
      <PageWrapper>
        <div className="space-y-5 min-w-0">

          {/* Mobile Slim Header */}
          <div className="lg:hidden bg-white p-3 rounded-[18px] border border-[#ECEEF2] shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => router.push('/admin/dashboard')}
                  aria-label="All Groups"
                  className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#181A20] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <ArrowLeft size={15} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-sm font-extrabold text-[#181A20] truncate leading-tight">{group.name}</h1>
                  <p className="text-[11px] font-semibold text-[#686B78] truncate tabular-nums">
                    {formatCurrency(group.totalAmount)} · {formatCurrency(group.monthlyContribution)}/mo · {group.duration}m
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadGroupSchedulePDF(group)}
                  title="Scheme PDF"
                  className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center cursor-pointer"
                >
                  <Download size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(true)}
                  title="Add Member"
                  className="h-8 px-2.5 rounded-xl bg-[#FF5200] text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} /> Add
                </button>
              </div>
            </div>

            <div className="flex bg-[#F4F5F7] rounded-xl p-1 gap-1 overflow-x-auto scrollbar-hide">
              {[
                { id: 'overview', name: 'Overview', icon: Info },
                { id: 'payments', name: 'Payments', icon: Wallet },
                { id: 'auction', name: 'Auction', icon: Trophy },
                { id: 'members', name: 'Members', icon: Users },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all whitespace-nowrap cursor-pointer',
                    activeTab === tab.id ? 'bg-[#FF5200] text-white shadow-xs' : 'text-[#686B78]'
                  )}
                >
                  {tab.name}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Header */}
          <div className="hidden lg:flex bg-white p-6 rounded-[24px] border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.035)] items-center justify-between gap-4">
            <div className="space-y-3 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => router.push('/admin/dashboard')}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#F4F5F7] border border-[#ECEEF2] text-[#181A20] text-xs font-bold hover:bg-[#FFF3EC] hover:text-[#FF5200] hover:border-[#FFD9C4] transition-all shrink-0 cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  All Groups
                </button>
                <span className="text-[11px] font-bold bg-[#F4F5F7] text-[#686B78] px-2.5 py-1 rounded-full">
                  ID: {group.id.slice(-6).toUpperCase()}
                </span>
                <span className={cn(
                  'text-[11px] font-extrabold px-2.5 py-1 rounded-full border',
                  group.status === 'UPCOMING'
                    ? 'bg-[#FFF3EC] text-[#FF5200] border-[#FFD9C4]'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                )}>
                  {group.status}
                </span>
              </div>

              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-[#FF5200] flex items-center justify-center text-white font-extrabold text-xl shadow-sm shadow-[#FF5200]/20 shrink-0">
                  {group.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h1 className="text-2xl font-extrabold text-[#181A20] truncate">{group.name}</h1>
                  <p className="text-sm font-semibold text-[#686B78] mt-0.5 tabular-nums">
                    {formatCurrency(group.totalAmount)} Pool · {formatCurrency(group.monthlyContribution)}/mo · {group.duration} months
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIsMemberModalOpen(true)}
                className="h-11 px-4 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold transition-all text-xs flex items-center gap-1.5 shadow-sm shadow-[#FF5200]/20 cursor-pointer"
              >
                <Plus size={16} />
                Add Member
              </button>
              <button
                type="button"
                onClick={() => downloadGroupSchedulePDF(group)}
                className="h-11 px-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold hover:bg-emerald-100 transition-all flex items-center gap-1.5 text-xs cursor-pointer"
              >
                <Download size={16} />
                Scheme PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditCalculationType(group.calculationType || 'VARIATION_1');
                  setEditTotalAmount(group.totalAmount);
                  setEditMembersLimit(group.membersLimit || group.duration || 20);
                  setEditMonthlyContribution(group.monthlyContribution);
                  setEditLiftedContribution(group.liftedContribution || 0);
                  setEditStartBid(group.startBid || 0);
                  setEditCommissionPct(group.commissionPct > 0 ? group.commissionPct : (scheduleData.agentEarningsPct || 5.0));
                  setEditDueDay(group.dueDay ? String(group.dueDay) : '');
                  setIsEditModalOpen(true);
                }}
                className="h-11 px-4 rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] text-[#181A20] font-bold hover:bg-[#F4F5F7] transition-all text-xs cursor-pointer"
              >
                Edit Group
              </button>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <div className="hidden lg:flex bg-white rounded-2xl p-1.5 border border-[#ECEEF2] shadow-xs overflow-x-auto scrollbar-hide gap-1">
            {[
              { id: 'overview', name: 'Overview', icon: Info },
              { id: 'payments', name: 'Payments', icon: Wallet },
              { id: 'auction', name: 'Auction', icon: Trophy },
              { id: 'members', name: 'Members', icon: Users },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-[#FF5200] text-white shadow-xs'
                    : 'text-[#686B78] hover:text-[#181A20] hover:bg-[#F4F5F7]'
                )}
              >
                <tab.icon size={15} />
                {tab.name}
              </button>
            ))}
          </div>

          <div className="min-h-[420px]">
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2 space-y-5">
                  <div className="bg-white p-5 sm:p-6 rounded-[22px] border border-[#ECEEF2] shadow-xs">
                    <h3 className="text-lg font-extrabold text-[#181A20] mb-5">Group Overview</h3>
                    <div className="grid grid-cols-2 gap-4 sm:gap-6">
                      <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-4">
                        <p className="text-[11px] text-[#686B78] font-bold">Total Chit Value</p>
                        <p className="text-xl sm:text-2xl font-extrabold text-[#181A20] tabular-nums mt-1">{formatCurrency(group.totalAmount)}</p>
                      </div>
                      <div className="rounded-2xl bg-[#FFF3EC] border border-[#FFD9C4] p-4">
                        <p className="text-[11px] text-[#686B78] font-bold">Monthly Pay Amount</p>
                        <p className="text-xl sm:text-2xl font-extrabold text-[#FF5200] tabular-nums mt-1">{formatCurrency(group.monthlyContribution)}</p>
                      </div>
                      <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-4">
                        <p className="text-[11px] text-[#686B78] font-bold">Duration</p>
                        <p className="text-base sm:text-lg font-extrabold text-[#181A20] mt-1">{group.duration} Months</p>
                      </div>
                      <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-4">
                        <p className="text-[11px] text-[#686B78] font-bold">Members Limit</p>
                        <p className="text-base sm:text-lg font-extrabold text-[#181A20] mt-1">{group.membersLimit || 20} Participants</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-5 sm:p-6 rounded-[22px] border border-[#ECEEF2] shadow-xs">
                    <h3 className="text-lg font-extrabold text-[#181A20] mb-4 flex items-center gap-2">
                      <CheckCircle2 className="text-[#FF5200]" size={20} /> Agent Commission Details
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-2xl bg-[#FFF3EC] border border-[#FFD9C4] p-4">
                        <p className="text-[11px] text-[#686B78] font-bold">Commission Rate</p>
                        <p className="text-2xl font-extrabold text-[#FF5200] mt-1 tabular-nums">
                          {group.commissionPct > 0 ? group.commissionPct : scheduleData.agentEarningsPct}%
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-4">
                        <p className="text-[11px] text-[#686B78] font-bold">Earned Over Cycle</p>
                        <p className="text-2xl font-extrabold text-[#181A20] mt-1 tabular-nums">₹{scheduleData.agentEarnings.toLocaleString('en-IN')}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="bg-white p-6 rounded-[22px] border border-[#ECEEF2] shadow-xs text-center flex flex-col items-center justify-center">
                    <p className="text-xs text-[#686B78] font-extrabold uppercase tracking-wider mb-4">Seat Fill Progress</p>
                    <div className="relative inline-flex items-center justify-center mb-4">
                      <svg className="w-32 h-32 transform -rotate-90">
                        <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="9" fill="transparent" className="text-slate-100" />
                        <circle
                          cx="64"
                          cy="64"
                          r="56"
                          stroke="currentColor"
                          strokeWidth="9"
                          strokeLinecap="round"
                          fill="transparent"
                          strokeDasharray={351.8}
                          strokeDashoffset={351.8 * (1 - Math.min(1, (group.members?.length || 0) / (group.membersLimit || 20)))}
                          className="text-[#FF5200]"
                        />
                      </svg>
                      <span className="absolute text-2xl font-extrabold text-[#181A20] tabular-nums">
                        {Math.min(100, Math.floor(((group.members?.length || 0) / (group.membersLimit || 20)) * 100))}%
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-[#181A20]">
                      {group.members?.length || 0} of {group.membersLimit || 20} filled
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* DYNAMIC PAYMENTS TRACKER TAB */}
            {activeTab === 'payments' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3.5 sm:space-y-4">
                {/* Mobile Clean 2-Line Month & Collection Bar */}
                <div className="lg:hidden bg-white rounded-[18px] border border-[#ECEEF2] px-3 py-2.5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={selectedMonth <= 1}
                        onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                        className="w-7 h-7 rounded-lg bg-[#F4F5F7] text-[#181A20] font-extrabold text-sm flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        ‹
                      </button>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFF3EC] text-[#FF5200] text-xs font-extrabold whitespace-nowrap">
                        Month {selectedMonth}/{group.duration}
                      </span>
                      <button
                        type="button"
                        disabled={selectedMonth >= group.duration}
                        onClick={() => setSelectedMonth((m) => Math.min(group.duration, m + 1))}
                        className="w-7 h-7 rounded-lg bg-[#F4F5F7] text-[#181A20] font-extrabold text-sm flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        ›
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowMobileTools((v) => !v)}
                      className={cn(
                        'h-7 px-2.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 border shrink-0 cursor-pointer',
                        showMobileTools
                          ? 'bg-[#FF5200] text-white border-[#FF5200]'
                          : 'bg-[#F8F9FB] text-[#181A20] border-[#ECEEF2]'
                      )}
                    >
                      <Trophy size={11} />
                      {showMobileTools ? 'Hide Tools' : 'Auction & Tools'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                    <span className="font-extrabold text-emerald-700 tabular-nums">
                      Collected: {formatCurrency(paymentStats.totalCollected)}
                    </span>
                    <span className="font-semibold text-[#686B78] tabular-nums">
                      {paymentStats.paidCount}/{paymentStats.totalMembers} paid · {paymentStats.pendingCount} due
                    </span>
                  </div>
                </div>

                {/* Dashboard Controls */}
                <div className={cn(showMobileTools ? 'block' : 'hidden lg:block', 'bg-white p-4 sm:p-5 rounded-[22px] border border-[#ECEEF2] shadow-xs space-y-4')}>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold text-[#181A20] flex items-center gap-1.5">
                        <Calendar size={15} className="text-[#FF5200]" /> Active month
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={selectedMonth <= 1}
                          onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                          className="w-10 h-11 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-[#181A20] font-extrabold flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          ‹
                        </button>
                        <div className="flex-1 min-w-0">
                          <CustomSelect
                            value={String(selectedMonth)}
                            onChange={(val) => setSelectedMonth(Number(val))}
                            options={Array.from({ length: group.duration }, (_, i) => ({
                              value: String(i + 1),
                              label: `Month ${i + 1}`,
                            }))}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={selectedMonth >= group.duration}
                          onClick={() => setSelectedMonth((m) => Math.min(group.duration, m + 1))}
                          className="w-10 h-11 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-[#181A20] font-extrabold flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          ›
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold text-[#181A20] flex items-center gap-1.5">
                        <IndianRupee size={15} className="text-[#FF5200]" /> Lifted Amount (₹)
                      </span>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-[#686B78]">₹</span>
                        <input
                          type="number"
                          value={liftAmountInput}
                          onChange={(e) => setLiftAmountInput(e.target.value)}
                          placeholder="Enter lift amount"
                          className="w-full h-11 pl-8 pr-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-bold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold text-[#181A20] flex items-center gap-1.5">
                        <TrendingUp size={15} className="text-amber-600" /> Winner member
                      </span>
                      {liftAmountInput && Number(liftAmountInput) > 0 ? (
                        <CustomSelect
                          value={selectedWinnerId}
                          onChange={(winnerId) => handleWinnerAndDividendChange(winnerId, Number(liftAmountInput))}
                          options={[
                            { value: 'none', label: 'Unclaimed / None' },
                            ...members.map((m) => ({ value: m.membershipId || m.id, label: m.name })),
                          ]}
                        />
                      ) : (
                        <div className="h-11 px-3.5 flex items-center rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-xs font-semibold text-slate-400">
                          Enter lift amount first
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={exportToCSV}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-extrabold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Download size={15} /> CSV
                    </button>
                    <button
                      type="button"
                      disabled={isReminding || paymentStats.pendingCount === 0}
                      onClick={async () => {
                        setIsReminding(true);
                        try {
                          const res = await fetch('/api/admin/notifications/remind-unpaid', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ groupId: group.id, month: selectedMonth }),
                          });
                          const data = await res.json();
                          if (!res.ok) throw new Error(data.error || 'Failed');
                          toast.success(data.message || 'Reminders sent');
                        } catch (err: any) {
                          toast.error(err.message || 'Could not send reminders');
                        } finally {
                          setIsReminding(false);
                        }
                      }}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-xs sm:text-sm font-extrabold text-white disabled:opacity-50 cursor-pointer"
                    >
                      {isReminding ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                      Remind {paymentStats.pendingCount || ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQueueOpen(true)}
                      disabled={paymentStats.pendingCount === 0}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-xs sm:text-sm font-extrabold text-white disabled:opacity-50 cursor-pointer"
                    >
                      <MessageCircle size={15} /> WA Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsMatrixOpen(true)}
                      disabled={members.length === 0}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#FFF3EC] border border-[#FFD9C4] text-xs sm:text-sm font-extrabold text-[#FF5200] hover:bg-[#FFE6D6] disabled:opacity-50 cursor-pointer"
                    >
                      <Grid3X3 size={15} /> Matrix
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const lines = members
                          .filter((m: any) => m.payments?.find((p: any) => p.month === selectedMonth)?.status !== 'PAID')
                          .map((m: any) => `${m.name}${m.phone ? ` ${m.phone}` : ''}`);
                        if (!lines.length) {
                          toast.success('Everyone has paid this month');
                          return;
                        }
                        await navigator.clipboard.writeText(lines.join('\n'));
                        toast.success(`Copied ${lines.length} unpaid member${lines.length === 1 ? '' : 's'}`);
                      }}
                      className="col-span-2 sm:col-span-1 flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] hover:bg-[#F4F5F7] text-xs sm:text-sm font-bold text-[#181A20] cursor-pointer"
                    >
                      <Copy size={15} /> Copy
                    </button>
                  </div>
                </div>

                {/* Desktop Dashboard Stats */}
                <div className="hidden lg:grid grid-cols-4 gap-3">
                  <AdminMetricCard label="Enrolled" value={paymentStats.totalMembers} icon={Users} iconClassName="bg-[#FFF3EC] text-[#FF5200]" delay={0.04} />
                  <AdminMetricCard label="Paid" value={paymentStats.paidCount} icon={CheckCircle2} iconClassName="bg-emerald-50 text-emerald-700" delay={0.08} />
                  <AdminMetricCard label="Pending" value={paymentStats.pendingCount} icon={Clock} iconClassName="bg-[#FFF3EC] text-[#D94300]" delay={0.12} />
                  <AdminMetricCard label={`Collected M${selectedMonth}`} value={formatCurrency(paymentStats.totalCollected)} icon={IndianRupee} iconClassName="bg-[#FFF3EC] text-[#FF5200]" delay={0.16} />
                </div>

                {/* Mobile Cards */}
                <div className="grid grid-cols-1 gap-3 lg:hidden">
                  {isLoadingMembers ? (
                    <PaymentsTableSkeleton rows={4} />
                  ) : (
                    filteredMembers.map((member, index) => {
                      const memberKey = member.membershipId || member.id;
                      const payment = member.payments?.find((p: any) => p.month === selectedMonth);
                      const isPaid = payment?.status === 'PAID';
                      const arrears = getMemberArrears(member, selectedMonth);
                      const liftedBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
                      const baseAmt = baseInstallment(group, !!liftedBefore);
                      const computedDue = baseAmt + arrears;
                      const dbValue = payment?.paidAmount != null ? payment.amount : Math.max(payment?.amount || 0, computedDue);
                      const currentInputValue = customAmounts[memberKey] !== undefined ? customAmounts[memberKey] : dbValue.toString();
                      const currentPaidValue = paidAmounts[memberKey] !== undefined ? paidAmounts[memberKey] : (payment?.paidAmount != null ? payment.paidAmount.toString() : '');
                      const isPartial = !isPaid && parseFloat(currentPaidValue || '0') > 0;

                      return (
                        <div key={`${memberKey}-${index}`} className="bg-white p-4 rounded-[22px] border border-[#ECEEF2] shadow-xs space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] font-extrabold text-sm flex items-center justify-center shrink-0">
                                {member.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-[#181A20] truncate">{member.name}</p>
                                <p className="text-xs text-[#686B78] font-semibold">{member.phone}</p>
                              </div>
                            </div>
                            <span
                              className={cn(
                                'px-2.5 py-1 rounded-full text-[11px] font-extrabold border shrink-0',
                                isPaid
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : isPartial
                                    ? 'bg-[#FFF3EC] text-[#FF5200] border-[#FFD9C4]'
                                    : 'bg-[#F4F5F7] text-[#686B78] border-[#ECEEF2]'
                              )}
                            >
                              {isPaid ? 'Paid' : isPartial ? 'Partial' : 'Pending'}
                            </span>
                          </div>

                          {arrears > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#FF5200] bg-[#FFF3EC] border border-[#FFD9C4] px-2.5 py-0.5 rounded-full">
                              ₹{baseAmt.toLocaleString('en-IN')} + ₹{arrears.toLocaleString('en-IN')} prev due
                            </span>
                          )}

                          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                            <div>
                              <span className="text-[11px] font-bold text-[#686B78] block mb-1">Total Due (₹)</span>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-[#686B78]">₹</span>
                                <input
                                  type="number"
                                  value={currentInputValue}
                                  onChange={(e) => setCustomAmounts({ ...customAmounts, [memberKey]: e.target.value })}
                                  onBlur={() => handleSaveCustomAmount(member.id, member.membershipId)}
                                  className="w-full h-11 pl-7 pr-3 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-extrabold tabular-nums text-[#181A20] focus:bg-white focus:border-[#FF5200] outline-none"
                                />
                              </div>
                            </div>
                            <div>
                              <span className="text-[11px] font-bold text-[#686B78] block mb-1">Amt Paid (₹)</span>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-[#686B78]">₹</span>
                                <input
                                  type="number"
                                  value={currentPaidValue}
                                  placeholder="0"
                                  onChange={(e) => setPaidAmounts((prev) => ({ ...prev, [memberKey]: e.target.value }))}
                                  onBlur={() => handleSavePaidAmount(member.id, member.membershipId)}
                                  className="w-full h-11 pl-7 pr-3 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-extrabold tabular-nums text-[#181A20] focus:bg-white focus:border-[#FF5200] outline-none"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="inline-flex bg-[#F4F5F7] p-0.5 rounded-xl gap-0.5">
                              {(['CASH', 'UPI', 'BANK'] as const).map((modeOption) => {
                                const activeMode = paymentModes[memberKey] || (payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH');
                                return (
                                  <button
                                    key={modeOption}
                                    type="button"
                                    onClick={() => setPaymentModes((prev) => ({ ...prev, [memberKey]: modeOption }))}
                                    className={cn(
                                      'px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer',
                                      activeMode === modeOption
                                        ? 'bg-white text-[#FF5200] shadow-2xs'
                                        : 'text-[#686B78]'
                                    )}
                                  >
                                    {modeOption}
                                  </button>
                                );
                              })}
                            </div>
                            {payment?.utrNumber && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FFF3EC] border border-[#FFD9C4] text-[10px] font-extrabold text-[#FF5200]">
                                UTR: {payment.utrNumber}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTogglePaymentStatus(member.id, isPaid ? 'PAID' : 'PENDING', member.membershipId)}
                              className={cn(
                                'flex-1 h-11 rounded-2xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                                isPaid
                                  ? 'bg-amber-50 border border-amber-200 text-amber-800'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                              )}
                            >
                              {isPaid ? 'Mark Pending' : payment?.utrNumber ? 'Verify UTR & Mark Paid' : 'Mark Paid'}
                            </button>
                            <button
                              type="button"
                              onClick={() => sendWhatsAppStatusMessage(member)}
                              className="w-11 h-11 rounded-2xl bg-[#25D366] text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <MessageCircle size={17} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(member.id, member.name, member.membershipId)}
                              className="w-11 h-11 rounded-2xl border border-[#ECEEF2] text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Clean Desktop Zero-Scroll Ledger */}
                <div className="hidden lg:block bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs overflow-hidden">
                  <div className="flex items-center justify-between px-4 xl:px-5 py-3 border-b border-slate-100 bg-[#F8F9FB] text-[11px] font-extrabold uppercase tracking-wider text-[#686B78]">
                    <span>Member</span>
                    <span>Due · Paid · Mode · Actions</span>
                  </div>

                  {isLoadingMembers ? (
                    <div className="p-4"><PaymentsTableSkeleton rows={3} /></div>
                  ) : filteredMembers.length === 0 ? (
                    <div className="py-16 text-center text-sm font-semibold text-[#686B78]">
                      No members match the selected filter
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {filteredMembers.map((member, index) => {
                        const memberKey = member.membershipId || member.id;
                        const payment = member.payments?.find((p: any) => p.month === selectedMonth);
                        const isPaid = payment?.status === 'PAID';
                        const isWinner = member.liftedMonths?.includes(selectedMonth);
                        const hasWonBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
                        const arrears = getMemberArrears(member, selectedMonth);
                        const hasArrears = arrears > 0;
                        const baseAmt = baseInstallment(group, !!hasWonBefore);
                        const computedDue = baseAmt + arrears;
                        const dbValue = payment?.paidAmount != null ? payment.amount : Math.max(payment?.amount || 0, computedDue);
                        const currentInputValue = customAmounts[memberKey] !== undefined ? customAmounts[memberKey] : dbValue.toString();
                        const currentPaidValue = paidAmounts[memberKey] !== undefined ? paidAmounts[memberKey] : (payment?.paidAmount != null ? payment.paidAmount.toString() : '');
                        const paidNum = parseFloat(currentPaidValue || '0');
                        const isPartial = !isPaid && paidNum > 0;
                        const activeMode = paymentModes[memberKey] || (payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH');
                        const nextMode: 'CASH' | 'UPI' | 'BANK' = activeMode === 'CASH' ? 'UPI' : activeMode === 'UPI' ? 'BANK' : 'CASH';

                        return (
                          <div
                            key={`${memberKey}-${index}`}
                            className="px-4 xl:px-5 py-3 hover:bg-[#F8F9FB] transition-colors flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="w-9 h-9 rounded-2xl bg-[#FFF3EC] text-[#FF5200] text-xs font-extrabold flex items-center justify-center shrink-0">
                                {member.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="text-sm font-extrabold text-[#181A20] truncate max-w-[170px] xl:max-w-[230px]">
                                    {member.name}
                                  </p>
                                  <span
                                    className={cn(
                                      'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold',
                                      isPaid
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : isPartial
                                          ? 'bg-[#FFF3EC] text-[#FF5200]'
                                          : 'bg-[#F4F5F7] text-[#686B78]'
                                    )}
                                  >
                                    {isPaid ? 'Paid' : isPartial ? 'Partial' : 'Pending'}
                                  </span>
                                  {member.liftedMonths && member.liftedMonths.length > 0 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 whitespace-nowrap">
                                      🏆 M{member.liftedMonths.join(',')}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap mt-0.5 text-xs text-[#686B78] font-semibold">
                                  <span>{member.phone}</span>
                                  {hasArrears && (
                                    <span className="text-[11px] font-extrabold text-[#FF5200]">
                                      +₹{arrears.toLocaleString('en-IN')} prev due
                                    </span>
                                  )}
                                  {payment?.utrNumber && (
                                    <span
                                      title={payment.utrNumber}
                                      className="px-1.5 py-0.5 rounded-md bg-[#FFF3EC] text-[#FF5200] font-mono text-[10px] font-bold"
                                    >
                                      UTR …{payment.utrNumber.slice(-6)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
                              <div className="relative flex items-center" title="Total Due (₹)">
                                <span className="absolute left-2 text-[11px] font-extrabold text-[#686B78]">₹</span>
                                <input
                                  type="number"
                                  value={currentInputValue}
                                  aria-label="Total due amount"
                                  onChange={(e) => setCustomAmounts({ ...customAmounts, [memberKey]: e.target.value })}
                                  onBlur={() => handleSaveCustomAmount(member.id, member.membershipId)}
                                  className={cn(
                                    'w-[84px] xl:w-24 h-9 pl-5 pr-1.5 rounded-xl border text-xs font-extrabold tabular-nums focus:outline-none focus:ring-2',
                                    hasWonBefore ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      : isWinner ? 'border-amber-300 bg-amber-50 text-amber-700'
                                        : 'border-[#E2E5EC] bg-white text-[#181A20] focus:border-[#FF5200]'
                                  )}
                                />
                              </div>

                              <div className="relative flex items-center" title="Amount Paid (₹)">
                                <span className="absolute left-2 text-[11px] font-extrabold text-[#686B78]">₹</span>
                                <input
                                  type="number"
                                  value={currentPaidValue}
                                  placeholder="Paid"
                                  aria-label="Amount paid"
                                  onChange={(e) => setPaidAmounts((prev) => ({ ...prev, [memberKey]: e.target.value }))}
                                  onBlur={() => handleSavePaidAmount(member.id, member.membershipId)}
                                  className={cn(
                                    'w-[84px] xl:w-24 h-9 pl-5 pr-1.5 rounded-xl border text-xs font-extrabold tabular-nums focus:outline-none focus:ring-2',
                                    currentPaidValue && paidNum + 0.001 >= parseFloat(currentInputValue || '0')
                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      : isPartial
                                        ? 'border-[#FFD9C4] bg-[#FFF3EC] text-[#FF5200]'
                                        : 'border-[#E2E5EC] bg-white text-[#181A20]'
                                  )}
                                />
                              </div>

                              <button
                                type="button"
                                title="Switch payment mode (CASH / UPI / BANK)"
                                onClick={() => setPaymentModes((prev) => ({ ...prev, [memberKey]: nextMode }))}
                                className={cn(
                                  'h-9 w-[52px] rounded-xl border text-[11px] font-extrabold transition-colors cursor-pointer shrink-0',
                                  activeMode === 'UPI'
                                    ? 'bg-[#FFF3EC] border-[#FFD9C4] text-[#FF5200]'
                                    : activeMode === 'BANK'
                                      ? 'bg-slate-100 border-slate-200 text-[#181A20]'
                                      : 'bg-[#F8F9FB] border-[#ECEEF2] text-[#686B78]'
                                )}
                              >
                                {activeMode}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleTogglePaymentStatus(member.id, isPaid ? 'PAID' : 'PENDING', member.membershipId)}
                                className={cn(
                                  'h-9 text-xs font-extrabold px-3 rounded-xl border transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0',
                                  isPaid ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                                )}
                              >
                                {isPaid ? 'Pending' : payment?.utrNumber ? 'Verify' : 'Mark Paid'}
                              </button>
                              <button
                                type="button"
                                onClick={() => sendWhatsAppStatusMessage(member)}
                                className="w-9 h-9 rounded-xl bg-[#25D366]/15 text-[#128C7E] hover:bg-[#25D366]/25 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                title="Send WhatsApp Reminder"
                              >
                                <MessageCircle size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(member.id, member.name, member.membershipId)}
                                className="w-9 h-9 rounded-xl border border-[#ECEEF2] hover:bg-rose-50 text-rose-500 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                title="Remove Chit"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* LIVE AUCTION TAB */}
            {activeTab === 'auction' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
                {!currentAuction ? (
                  <div className="text-center py-16 px-4 bg-white border border-dashed border-[#ECEEF2] rounded-[22px]">
                    <p className="text-[#686B78] font-semibold mb-4">
                      No open auction right now. Ready to open Month {getNextAuctionMonth()}.
                    </p>
                    <button
                      type="button"
                      onClick={handleScheduleAuction}
                      className="h-11 px-6 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold text-sm cursor-pointer"
                    >
                      Schedule Month {getNextAuctionMonth()} Auction
                    </button>
                  </div>
                ) : (
                  <div className="bg-white p-6 sm:p-8 rounded-[22px] border border-[#ECEEF2] shadow-xs max-w-xl mx-auto text-center">
                    <span className="inline-flex px-3 py-1 rounded-full bg-[#FFF3EC] text-[#FF5200] text-xs font-extrabold mb-3">
                      Month {currentAuction.month} Auction
                    </span>
                    <h3 className="text-2xl font-extrabold text-[#181A20] mb-6">Live Bidding Panel</h3>
                    <div className="grid grid-cols-2 gap-3.5 mb-6">
                      <div className="bg-[#F8F9FB] p-4 rounded-2xl border border-[#ECEEF2]">
                        <p className="text-[11px] text-[#686B78] font-bold uppercase mb-1">Prize Value</p>
                        <p className="text-xl font-extrabold text-[#181A20] tabular-nums">{formatCurrency(currentAuction.prizeValue)}</p>
                      </div>
                      <div className="bg-[#FFF3EC] p-4 rounded-2xl border border-[#FFD9C4]">
                        <p className="text-[11px] text-[#FF5200] font-bold uppercase mb-1">Winning Bid</p>
                        <p className="text-xl font-extrabold text-[#FF5200] tabular-nums">{formatCurrency(currentAuction.winningBid || 0)}</p>
                      </div>
                    </div>
                    {currentAuction.status === 'UPCOMING' && (
                      <button
                        type="button"
                        onClick={() => handleAuctionStatus('OPEN')}
                        disabled={isUpdatingAuction}
                        className="w-full h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold text-sm cursor-pointer"
                      >
                        Start Auction
                      </button>
                    )}
                    {currentAuction.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={() => handleAuctionStatus('CLOSED')}
                        disabled={isUpdatingAuction}
                        className="w-full h-12 rounded-2xl bg-[#181A20] hover:bg-black text-white font-extrabold text-sm cursor-pointer"
                      >
                        Close Auction
                      </button>
                    )}

                    {/* Incoming Member Bids / Lift Requests */}
                    <div className="mt-6 pt-5 border-t border-slate-100 text-left space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#181A20]">
                          Member Bids &amp; Requests ({currentAuction.bids?.length || 0})
                        </h4>
                        <span className="text-[11px] font-bold text-[#686B78]">
                          Live portal bids
                        </span>
                      </div>

                      {!currentAuction.bids || currentAuction.bids.length === 0 ? (
                        <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] text-xs font-semibold text-[#686B78] text-center">
                          No member bids or lift requests yet.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {currentAuction.bids.map((bid: any) => (
                            <div
                              key={bid.id}
                              className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-[#181A20] truncate">
                                  {bid.user?.name || 'Member'}
                                </p>
                                <p className="text-[11px] text-[#686B78] font-semibold">
                                  {bid.amount > 0 ? `Bid ₹${Number(bid.amount).toLocaleString('en-IN')}` : 'Requested chit lift'} ·{' '}
                                  {new Date(bid.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                </p>
                              </div>
                              {currentAuction.status === 'OPEN' && bid.user?.id && (
                                <button
                                  type="button"
                                  disabled={isUpdatingAuction}
                                  onClick={() => handleAuctionStatus('CLOSED', bid.user.id)}
                                  className="h-9 px-3.5 rounded-xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
                                >
                                  Pick Winner
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* MEMBERS LIST TAB */}
            {activeTab === 'members' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-100 bg-[#F8F9FB]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center">
                        <Users size={17} />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#181A20]">Members</h3>
                        <p className="text-xs text-[#686B78] font-semibold">
                          {group.members?.length || 0} enrolled
                          {group.membersLimit ? ` · ${group.membersLimit} limit` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsMemberModalOpen(true)}
                      className="h-10 px-4 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={15} /> Add Member
                    </button>
                  </div>

                  {!group.members || group.members.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                      <div className="w-14 h-14 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mb-3">
                        <Users size={24} />
                      </div>
                      <h4 className="text-base font-extrabold text-[#181A20]">No members yet</h4>
                      <p className="text-xs text-[#686B78] mt-1 mb-5">Add members to start this chit group.</p>
                      <button
                        type="button"
                        onClick={() => setIsMemberModalOpen(true)}
                        className="h-11 px-5 rounded-2xl bg-[#FF5200] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                      >
                        <Plus size={15} /> Add First Member
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {group.members.map((m: any) => {
                        const name = m.customName || m.user?.name || 'Member';
                        const phone = m.user?.phone || m.user?.mobile;

                        return (
                          <div key={m.id} className="flex items-center gap-3 px-4 sm:px-5 py-3.5 hover:bg-[#F8F9FB] transition-colors">
                            <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] text-sm font-extrabold flex items-center justify-center shrink-0">
                              {name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-extrabold text-[#181A20] truncate">{name}</p>
                                {m.status === 'PENDING' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFF3EC] text-[#D94300]">
                                    Pending
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700">
                                    <CheckCircle2 size={10} /> Active
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-[#686B78] font-semibold">
                                {phone && (
                                  <span className="inline-flex items-center gap-1">
                                    <Phone size={11} className="text-slate-400" />
                                    {phone}
                                  </span>
                                )}
                                {m.customName && m.user?.name && (
                                  <span className="text-slate-400">Account: {m.user.name}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {m.status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveMember(m.id)}
                                  disabled={approvingMemberId === m.id}
                                  className="h-9 px-3 rounded-xl bg-[#FF5200] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-60 cursor-pointer"
                                >
                                  {approvingMemberId === m.id ? <Loader2 size={12} className="animate-spin" /> : null}
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  openMemberWhatsApp({
                                    id: m.userId,
                                    name,
                                    phone,
                                    mobile: m.user?.mobile,
                                  })
                                }
                                className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center cursor-pointer"
                                title="WhatsApp"
                              >
                                <MessageCircle size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditMemberNameModal({ isOpen: true, membershipId: m.id, name: m.customName || m.user?.name || '' })}
                                className="h-9 w-9 rounded-xl border border-[#ECEEF2] text-[#686B78] hover:bg-[#FFF3EC] hover:text-[#FF5200] flex items-center justify-center cursor-pointer"
                                title="Edit name"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(m.userId, name)}
                                className="h-9 w-9 rounded-xl border border-[#ECEEF2] text-[#686B78] hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                                title="Remove"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </PageWrapper>

      {/* MemberSelectorModal */}
      <MemberSelectorModal
        isOpen={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        onSelect={handleAddMember}
        isSubmitting={isAddingMember}
      />

      {/* Edit Member Name Modal */}
      {editMemberNameModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px] sm:p-4">
          <div className="bg-white rounded-t-[28px] sm:rounded-[28px] p-6 max-w-sm w-full shadow-2xl space-y-4 border border-[#ECEEF2]">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-extrabold text-[#181A20]">Edit Display Name</h3>
              <button
                type="button"
                onClick={() => setEditMemberNameModal({ isOpen: false, membershipId: '', name: '' })}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#686B78]">Sets a custom display name for this member in this group.</p>
            <form onSubmit={handleUpdateMemberName} className="space-y-4">
              <input
                type="text"
                value={editMemberNameModal.name}
                onChange={(e) => setEditMemberNameModal((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Enter display name"
                className="w-full h-12 px-4 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus:bg-white focus:border-[#FF5200] outline-none text-sm font-semibold text-[#181A20]"
                autoFocus
              />
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditMemberNameModal({ isOpen: false, membershipId: '', name: '' })}
                  className="flex-1 h-11 rounded-2xl bg-[#F4F5F7] font-bold text-[#686B78] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingMemberName}
                  className="flex-[2] h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold flex items-center justify-center gap-2 text-xs cursor-pointer"
                >
                  {isUpdatingMemberName ? <Loader2 size={16} className="animate-spin" /> : <Pencil size={15} />}
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Group Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px] sm:p-4">
          <div className="bg-white rounded-t-[28px] sm:rounded-[28px] w-full sm:max-w-md shadow-2xl overflow-hidden border border-[#ECEEF2]">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mt-3 sm:hidden" />
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-lg font-extrabold text-[#181A20]">Edit Group</h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleUpdateGroup} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#686B78]">Calculation Type</label>
                <div className="grid grid-cols-2 gap-1.5 bg-[#F4F5F7] p-1 rounded-2xl">
                  {(['VARIATION_1', 'VARIATION_2'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setEditCalculationType(v)}
                      className={cn(
                        'h-9 rounded-xl text-xs font-extrabold transition-all cursor-pointer',
                        editCalculationType === v ? 'bg-white text-[#FF5200] shadow-xs' : 'text-[#686B78]'
                      )}
                    >
                      {v === 'VARIATION_1' ? 'Return Pay' : 'Fixed Pay'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#686B78]">Group Name</label>
                <input name="name" defaultValue={group.name} required className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#686B78]">Total Amount</label>
                  <input name="totalAmount" type="number" value={editTotalAmount} onChange={(e) => setEditTotalAmount(Number(e.target.value) || 0)} required className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#686B78]">Members Limit</label>
                  <input name="membersLimit" type="number" value={editMembersLimit} onChange={(e) => setEditMembersLimit(Number(e.target.value) || 0)} required className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#686B78]">Monthly Pay</label>
                  <input name="monthlyContribution" type="number" value={editMonthlyContribution} onChange={(e) => setEditMonthlyContribution(Number(e.target.value) || 0)} required className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
                </div>
                {editCalculationType === 'VARIATION_1' ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#686B78]">Lifted Pay</label>
                    <input name="liftedContribution" type="number" value={editLiftedContribution} onChange={(e) => setEditLiftedContribution(Number(e.target.value) || 0)} className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#686B78]">Start Bid</label>
                    <input name="startBid" type="number" value={editStartBid} onChange={(e) => setEditStartBid(Number(e.target.value) || 0)} className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#686B78]">Commission %</label>
                  <input name="commissionPct" type="number" step="0.1" value={editCommissionPct} onChange={(e) => setEditCommissionPct(Number(e.target.value) || 5)} required className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#686B78]">Monthly Due Day (1–28)</label>
                  <input
                    name="dueDay"
                    type="number"
                    min={1}
                    max={28}
                    value={editDueDay}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw) { setEditDueDay(''); return; }
                      const n = parseInt(raw, 10);
                      if (!isNaN(n)) setEditDueDay(String(Math.max(1, Math.min(28, n))));
                    }}
                    placeholder="e.g. 5"
                    className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-semibold text-[#181A20]"
                  />
                </div>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button type="button" onClick={() => setIsEditModalOpen(false)} className="flex-1 h-11 rounded-2xl bg-[#F4F5F7] font-bold text-[#686B78] text-xs cursor-pointer">Cancel</button>
                <button type="submit" disabled={isUpdatingGroup} className="flex-[2] h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold flex items-center justify-center gap-2 text-xs cursor-pointer">
                  {isUpdatingGroup ? <Loader2 size={16} className="animate-spin" /> : null}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Member Welcome WhatsApp Modal */}
      {memberWelcomeModal?.isOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px] sm:p-4">
          <div className="bg-white rounded-t-[28px] sm:rounded-[28px] p-6 max-w-md w-full shadow-2xl border border-[#ECEEF2] space-y-4">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <CheckCircle2 size={22} />
              </div>
              <button
                type="button"
                onClick={() => setMemberWelcomeModal(null)}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Member Registered!</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1">
                Send a welcome WhatsApp to <span className="font-bold text-[#181A20]">{memberWelcomeModal.member.name}</span>?
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]">
              <textarea
                className="w-full text-xs sm:text-sm text-[#181A20] bg-transparent outline-none resize-y min-h-[200px] max-h-[320px] leading-relaxed"
                value={memberWelcomeModal.text}
                onChange={(e) => setMemberWelcomeModal({ ...memberWelcomeModal, text: e.target.value })}
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setMemberWelcomeModal(null)}
                className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] text-xs cursor-pointer"
              >
                Skip
              </button>
              <button
                type="button"
                onClick={() => {
                  openWhatsApp(memberWelcomeModal.member.phone, memberWelcomeModal.text);
                  setMemberWelcomeModal(null);
                }}
                className="flex-[2] h-11 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-white font-extrabold flex items-center justify-center gap-2 text-xs cursor-pointer"
              >
                <MessageCircle size={16} /> Send WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Winner Alert Modal */}
      {winnerMessageModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px] sm:p-4">
          <div className="bg-white rounded-t-[28px] sm:rounded-[28px] p-6 max-w-sm w-full shadow-2xl space-y-4 border border-[#ECEEF2]">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <h3 className="text-lg font-extrabold text-[#181A20]">WhatsApp Notification</h3>
            <p className="text-xs sm:text-sm text-[#686B78] whitespace-pre-line text-left bg-[#F8F9FB] p-4 rounded-2xl border border-[#ECEEF2]">
              {winnerMessageModal.text}
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setWinnerMessageModal(null)}
                className="flex-1 h-11 rounded-2xl bg-[#F4F5F7] font-bold text-[#686B78] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  openWhatsApp(
                    winnerMessageModal.winner.phone || winnerMessageModal.winner.mobile,
                    winnerMessageModal.text
                  );
                  setWinnerMessageModal(null);
                }}
                className="flex-[2] h-11 rounded-2xl bg-[#25D366] text-white font-extrabold flex items-center justify-center gap-2 text-xs cursor-pointer"
              >
                <Send size={15} /> Send Alert
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Member Selector Modal */}
      <MemberSelectorModal
        isOpen={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        onSelect={(userId, chitCount) => handleAddMember(userId, chitCount)}
        isSubmitting={isAddingMember}
      />

      <SchemePdfModal
        group={schemePdfGroup}
        agent={{
          name: session?.user?.name,
          email: session?.user?.email,
          phone: (session?.user as any)?.phone,
        }}
        onClose={() => setSchemePdfGroup(null)}
      />

      <UnpaidQueueModal
        isOpen={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        groupName={group?.name || 'Chit Group'}
        month={selectedMonth}
        items={
          group
            ? buildUnpaidQueueItems({
                group,
                month: selectedMonth,
                members,
                customAmounts,
                paidAmounts,
                origin: typeof window !== 'undefined' ? window.location.origin : '',
              })
            : []
        }
      />

      <ChitMatrixModal
        isOpen={isMatrixOpen}
        onClose={() => setIsMatrixOpen(false)}
        groupName={group?.name || 'Chit Group'}
        duration={group?.duration || 1}
        members={members}
        onSelectMonth={(m) => setSelectedMonth(m)}
      />
    </AdminLayout>
  );
}
