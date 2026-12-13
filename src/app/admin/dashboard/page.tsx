'use client';












import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import AdminLayout from '@/components/layout/AdminLayout';
import { formatCurrency, cn } from '@/lib/utils';
import {
  Users,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Edit3,
  IndianRupee,
  Calendar,
  Loader2,
  Phone,
  UserX,
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  TrendingUp,
  Layers,
  Save,
  Download,
  MessageCircle,
  BarChart2,
  Percent,
  Send,
  Trophy,
  Copy,
  X,
  Minus,
  CheckSquare,
  Check,
  Grid3X3
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import PageWrapper from '@/components/layout/PageWrapper';
import { GroupsCatalogSkeleton, PaymentsTableSkeleton } from '@/components/ui/Skeleton';
import { AdminStatCard, AdminMetricCard } from '@/components/admin/AdminStatCard';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { toast } from 'sonner';
import CreateGroupModal from '@/components/admin/CreateGroupModal';
import { generateChitSchedule } from '@/lib/chitCalculations';
import { buildMemberWelcomeWhatsAppMessage, buildPaymentStatusWhatsAppMessage, buildUnpaidQueueItems, openWhatsApp } from '@/lib/whatsapp';
import { arrearsIntoMonth, baseInstallment } from '@/lib/arrears';
import SchemePdfModal from '@/components/admin/SchemePdfModal';
import UnpaidQueueModal from '@/components/admin/UnpaidQueueModal';
import ChitMatrixModal from '@/components/admin/ChitMatrixModal';
import GroupAuctionPanel from '@/components/admin/GroupAuctionPanel';

const getGroupSlug = (group: any) => {
  if (!group) return '';
  const cleanName = group.name.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${cleanName}-${group.id}`;
};

export default function Dashboard() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupSlug = searchParams.get('group');
  const queryParam = searchParams.get('q') || '';
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'members' | 'payments' | 'auction'>('payments');
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [groupSearchQuery, setGroupSearchQuery] = useState(queryParam);

  useEffect(() => {
    if (queryParam) setGroupSearchQuery(queryParam);
  }, [queryParam]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  // Group forms
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any | null>(null);
  const [groupCalcType, setGroupCalcType] = useState<'VARIATION_1' | 'VARIATION_2'>('VARIATION_1');
  const [groupFormData, setGroupFormData] = useState({
    name: '',
    totalValue: '',
    membersLimit: '',
    durationMonths: '',
    monthlyContribution: '',
    liftedContribution: '',
    startBid: '',
    commissionPct: '5'
  });
  const [isSubmittingGroup, setIsSubmittingGroup] = useState(false);
  const [groupErrors, setGroupErrors] = useState<Record<string, string>>({});
  const [groupToDelete, setGroupToDelete] = useState<any | null>(null);
  const [schemePdfGroup, setSchemePdfGroup] = useState<any | null>(null);
  const [isDeletingGroup, setIsDeletingGroup] = useState(false);

  // Member states
  const [members, setMembers] = useState<any[]>([]);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [memberFormData, setMemberFormData] = useState({ name: '', phone: '', chitCount: 1 });
  const [isSubmittingMember, setIsSubmittingMember] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<any | null>(null);
  const [isDeletingMember, setIsDeletingMember] = useState(false);
  const [isRemoveAllModalOpen, setIsRemoveAllModalOpen] = useState(false);
  const [isRemovingAllMembers, setIsRemovingAllMembers] = useState(false);
  const [selectedMembershipIds, setSelectedMembershipIds] = useState<string[]>([]);
  const [isRemoveSelectedModalOpen, setIsRemoveSelectedModalOpen] = useState(false);
  const [isRemovingSelected, setIsRemovingSelected] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const [editMemberModal, setEditMemberModal] = useState<{
    isOpen: boolean;
    membershipId: string;
    userId: string;
    name: string;
    phone: string;
    chitCount: number;
    initialChitCount: number;
  }>({
    isOpen: false,
    membershipId: '',
    userId: '',
    name: '',
    phone: '',
    chitCount: 1,
    initialChitCount: 1,
  });
  const [isUpdatingMemberDetails, setIsUpdatingMemberDetails] = useState(false);

  const handleUpdateMemberDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingMemberDetails(true);
    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          membershipId: editMemberModal.membershipId,
          userId: editMemberModal.userId,
          name: editMemberModal.name,
          phone: editMemberModal.phone,
          chitCount: editMemberModal.chitCount > editMemberModal.initialChitCount ? editMemberModal.chitCount : undefined
        }),
      });
      if (res.ok) {
        toast.success("Member details updated successfully!");
        setEditMemberModal({ isOpen: false, membershipId: '', userId: '', name: '', phone: '', chitCount: 1, initialChitCount: 1 });
        if (selectedGroup) {
          fetchGroupMembers(selectedGroup.id);
        }
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to update member details");
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setIsUpdatingMemberDetails(false);
    }
  };

  // Payment states
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [isReminding, setIsReminding] = useState(false);
  const [editingAmountUserId, setEditingAmountUserId] = useState<string | null>(null);
  const [customAmounts, setCustomAmounts] = useState<{ [userId: string]: string }>({});
  const [paidAmounts, setPaidAmounts] = useState<{ [userId: string]: string }>({});
  const [selectedWinnerId, setSelectedWinnerId] = useState<string>('none');
  const [winnerMessageModal, setWinnerMessageModal] = useState<{ isOpen: boolean, winner: any, text: string } | null>(null);
  const [memberWelcomeModal, setMemberWelcomeModal] = useState<{ isOpen: boolean; member: { name: string; phone: string }; text: string } | null>(null);
  const [liftAmountInput, setLiftAmountInput] = useState<string>('');
  const [isApplyingDividend, setIsApplyingDividend] = useState<boolean>(false);
  const [showMobileTools, setShowMobileTools] = useState<boolean>(false);
  const [paymentModes, setPaymentModes] = useState<{ [userId: string]: 'CASH' | 'UPI' | 'BANK' }>({});
  const [isQueueOpen, setIsQueueOpen] = useState<boolean>(false);
  const [isMatrixOpen, setIsMatrixOpen] = useState<boolean>(false);

  useEffect(() => {
    fetchGroups();
  }, []);

  useEffect(() => {
    if (!groupSlug) {
      setSelectedGroup(null);
      return;
    }
    if (groups.length === 0) return;

    // Prefer trailing Mongo ObjectId (24 hex), fallback to last slug segment
    const targetId =
      groupSlug.match(/([a-f0-9]{24})$/i)?.[1] ||
      (groupSlug.includes('-') ? groupSlug.split('-').pop() : groupSlug);

    const found = groups.find((g) => g.id === targetId);
    setSelectedGroup(found || null);
  }, [groupSlug, groups]);

  const goBackToGroups = () => {
    setSelectedGroup(null);
    setSelectedMembershipIds([]);
    setMemberSearchQuery('');
    setActiveTab('payments');
    router.replace('/admin/dashboard');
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
      groupName: selectedGroup?.name || 'Chit Group',
      chitCount: userChits,
      monthlyContribution: selectedGroup?.monthlyContribution,
      liftedContribution: selectedGroup?.liftedContribution,
      duration: selectedGroup?.duration,
      totalAmount: selectedGroup?.totalAmount,
      membersLimit: selectedGroup?.membersLimit,
      startDate: selectedGroup?.startDate,
      groupStatus: selectedGroup?.status,
      currentMonth: selectedGroup?.currentMonth,
      agentName: session?.user?.name,
      loginUrl: `${window.location.origin}/auth/member/login`,
    });
    setMemberWelcomeModal({
      isOpen: true,
      member: { name: member.name, phone },
      text,
    });
  };

  useEffect(() => {
    if (selectedGroup) {
      fetchGroupMembers(selectedGroup.id);
      // Pre-fill lift amount: use liftedContribution if stored, else default to totalAmount (prize value)
      const liftAmt = selectedGroup.liftedContribution
        ? selectedGroup.liftedContribution
        : selectedGroup.totalAmount;
      setLiftAmountInput(String(liftAmt ?? ''));
      setSelectedWinnerId('none');
      setSelectedMonth(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroup?.id]);

  // --- API calls for groups ---
  const fetchGroups = async () => {
    setIsLoadingGroups(true);
    try {
      const res = await fetch('/api/groups');
      const data = await res.json();
      setGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Failed to load groups directory");
    } finally {
      setIsLoadingGroups(false);
    }
  };

  const handleCreateOrUpdateGroup = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client-side validation
    const errors: Record<string, string> = {};
    if (!groupFormData.name?.trim()) {
      errors.name = "Group Name is required";
    }

    if (!groupFormData.totalValue) {
      errors.totalValue = "Total Pool Value is required";
    } else if (isNaN(Number(groupFormData.totalValue)) || Number(groupFormData.totalValue) <= 0) {
      errors.totalValue = "Must be a valid positive number";
    }

    if (!groupFormData.monthlyContribution) {
      errors.monthlyContribution = "Monthly contribution is required";
    } else if (isNaN(Number(groupFormData.monthlyContribution)) || Number(groupFormData.monthlyContribution) <= 0) {
      errors.monthlyContribution = "Must be a valid positive number";
    }

    if (!groupFormData.durationMonths) {
      errors.durationMonths = "Duration is required";
    } else if (isNaN(Number(groupFormData.durationMonths)) || Number(groupFormData.durationMonths) <= 0) {
      errors.durationMonths = "Must be a valid positive integer";
    }

    if (!groupFormData.membersLimit) {
      errors.membersLimit = "Members limit is required";
    } else if (isNaN(Number(groupFormData.membersLimit)) || Number(groupFormData.membersLimit) <= 0) {
      errors.membersLimit = "Must be a valid positive integer";
    }

    if (Object.keys(errors).length > 0) {
      setGroupErrors(errors);
      toast.error("Please correct the form errors before submitting");
      return;
    }

    setGroupErrors({});
    setIsSubmittingGroup(true);
    try {
      const url = '/api/groups';
      const method = editingGroup ? 'PUT' : 'POST';
      const payload = editingGroup
        ? { id: editingGroup.id, ...groupFormData, calculationType: groupCalcType }
        : { ...groupFormData, calculationType: groupCalcType };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        toast.success(editingGroup ? "Group updated successfully!" : "Group created successfully!");
        setIsGroupModalOpen(false);
        setEditingGroup(null);
        // Reset form
        setGroupFormData({
          name: '',
          totalValue: '',
          membersLimit: '',
          durationMonths: '',
          monthlyContribution: '',
          liftedContribution: '',
          startBid: '',
          commissionPct: '5'
        });
        fetchGroups();
      } else {
        const errorData = await res.json();
        toast.error(errorData.error || "Failed to save group details");
      }
    } catch (err) {
      toast.error("Connection failed");
    } finally {
      setIsSubmittingGroup(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!groupToDelete) return;
    setIsDeletingGroup(true);
    try {
      const res = await fetch(`/api/groups?id=${groupToDelete.id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success("Group deleted successfully!");
        setGroupToDelete(null);
        if (selectedGroup?.id === groupToDelete.id) {
          router.push('/admin/dashboard');
        }
        fetchGroups();
      } else {
        toast.error("Failed to delete group");
      }
    } catch (err) {
      toast.error("Something went wrong");
    } finally {
      setIsDeletingGroup(false);
    }
  };

  // --- API calls for members ---
  const fetchGroupMembers = async (groupId: string) => {
    setIsLoadingMembers(true);
    try {
      const res = await fetch(`/api/admin/customers?groupId=${groupId}`);
      const data = await res.json();
      setMembers(Array.isArray(data) ? data : []);

      // Initialize custom amount values
      const amounts: { [userId: string]: string } = {};
      const paid: { [userId: string]: string } = {};
      const modes: { [userId: string]: 'CASH' | 'UPI' | 'BANK' } = {};
      if (Array.isArray(data)) {
        data.forEach((m) => {
          const key = m.membershipId || m.id;
          const payment = m.payments?.find((p: any) => p.month === selectedMonth);
          const liftedBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
          const carried = arrearsIntoMonth(m.payments, selectedMonth, m.arrearsByMonth, m.totalArrears);
          const computed = baseInstallment(selectedGroup, liftedBefore) + carried;
          const due = payment?.paidAmount != null ? payment.amount : Math.max(payment?.amount || 0, computed);
          amounts[key] = due.toString();
          paid[key] = payment?.paidAmount != null ? payment.paidAmount.toString() : '';
          modes[key] = payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH';
        });
      }
      setCustomAmounts(amounts);
      setPaidAmounts(paid);
      setPaymentModes(modes);
    } catch (err) {
      toast.error("Failed to load group members");
    } finally {
      setIsLoadingMembers(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberFormData.name || !memberFormData.phone || memberFormData.phone.length !== 10) {
      toast.error("Name and a valid 10-digit Phone number are required");
      return;
    }

    const countToAdd = Math.max(1, Number(memberFormData.chitCount) || 1);

    if (selectedGroup && members.length + countToAdd - 1 >= selectedGroup.membersLimit) {
      toast.error(`Cannot add more members. Group limit of ${selectedGroup.membersLimit} reached.`);
      return;
    }

    setIsSubmittingMember(true);
    try {
      const res = await fetch('/api/admin/customers/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: memberFormData.name,
          phone: memberFormData.phone,
          groupId: selectedGroup.id,
          chitCount: countToAdd
        })
      });

      if (res.ok) {
        const data = await res.json();
        toast.success(`${countToAdd} chit(s) added successfully!`);
        setIsMemberModalOpen(false);
        const memberName = data.user?.name || memberFormData.name;
        const memberPhone = data.user?.phone || memberFormData.phone;
        setMemberFormData({ name: '', phone: '', chitCount: 1 });
        fetchGroupMembers(selectedGroup.id);

        if (memberPhone) {
          const text = buildMemberWelcomeWhatsAppMessage({
            memberName,
            memberPhone,
            groupName: data.group?.name || selectedGroup.name,
            chitCount: data.chitCount || countToAdd,
            monthlyContribution: data.group?.monthlyContribution ?? selectedGroup.monthlyContribution,
            liftedContribution: data.group?.liftedContribution ?? selectedGroup.liftedContribution,
            duration: data.group?.duration ?? selectedGroup.duration,
            totalAmount: data.group?.totalAmount ?? selectedGroup.totalAmount,
            membersLimit: data.group?.membersLimit ?? selectedGroup.membersLimit,
            startDate: data.group?.startDate ?? selectedGroup.startDate,
            groupStatus: data.group?.status ?? selectedGroup.status,
            currentMonth: data.group?.currentMonth ?? selectedGroup.currentMonth,
            agentName: session?.user?.name,
            loginUrl: `${window.location.origin}/auth/member/login`,
            isNewAccount: Boolean(data.isNewAccount),
          });
          setMemberWelcomeModal({
            isOpen: true,
            member: { name: memberName, phone: memberPhone },
            text,
          });
        }
      } else {
        const errorData = await res.json();
        toast.error(errorData.error || "Failed to add member to group");
      }
    } catch (err) {
      toast.error("Failed to save member");
    } finally {
      setIsSubmittingMember(false);
    }
  };

  const handleRemoveMember = async (deleteAll: boolean = false) => {
    if (!memberToDelete) return;
    setIsDeletingMember(true);
    try {
      const url = (memberToDelete.membershipId && !deleteAll)
        ? `/api/admin/customers?membershipId=${memberToDelete.membershipId}`
        : `/api/admin/customers?userId=${memberToDelete.id}&groupId=${selectedGroup.id}`;
      const res = await fetch(url, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success(deleteAll ? "All chits of this member removed!" : "Member removed from group successfully!");
        setMemberToDelete(null);
        fetchGroupMembers(selectedGroup.id);
      } else {
        toast.error("Failed to remove member");
      }
    } catch (err) {
      toast.error("Something went wrong");
    } finally {
      setIsDeletingMember(false);
    }
  };

  const handleRemoveAllMembers = async () => {
    if (!selectedGroup) return;
    setIsRemovingAllMembers(true);
    try {
      const res = await fetch(`/api/admin/customers?all=true&groupId=${selectedGroup.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success("All members removed successfully!");
        setIsRemoveAllModalOpen(false);
        fetchGroupMembers(selectedGroup.id);
      } else {
        const errorData = await res.json();
        toast.error(errorData.error || "Failed to remove all members");
      }
    } catch (err) {
      toast.error("Something went wrong");
    } finally {
      setIsRemovingAllMembers(false);
    }
  };

  const handleRemoveSelected = async () => {
    if (selectedMembershipIds.length === 0) return;
    setIsRemovingSelected(true);
    try {
      const res = await fetch(
        `/api/admin/customers?membershipIds=${selectedMembershipIds.join(',')}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        toast.success(`${selectedMembershipIds.length} member(s) removed successfully!`);
        setIsRemoveSelectedModalOpen(false);
        setSelectedMembershipIds([]);
        fetchGroupMembers(selectedGroup.id);
      } else {
        const errorData = await res.json();
        toast.error(errorData.error || "Failed to remove selected members");
      }
    } catch (err) {
      toast.error("Something went wrong");
    } finally {
      setIsRemovingSelected(false);
    }
  };

  // --- API calls for payments & custom contributions ---
  const handleTogglePaymentStatus = async (userId: string, currentStatus: string, membershipId?: string) => {
    const nextStatus = currentStatus === 'PAID' ? 'PENDING' : 'PAID';
    const memberKey = membershipId || userId;
    const amountVal = parseFloat(customAmounts[memberKey]) || selectedGroup.monthlyContribution;
    // Mark Paid records the full due. Mark Pending clears the amount received.
    const paidAmountVal = nextStatus === 'PAID' ? amountVal : null;
    const modeVal = paymentModes[memberKey] || 'CASH';

    setMembers(prev => prev.map(m => {
      if (membershipId ? m.membershipId === membershipId : m.id === userId) {
        const existingPayment = m.payments.find((p: any) => p.month === selectedMonth);
        const otherPayments = m.payments.filter((p: any) => p.month !== selectedMonth);
        const updatedPayment = {
          ...existingPayment,
          month: selectedMonth,
          status: nextStatus,
          amount: amountVal,
          paidAmount: paidAmountVal,
          paymentMode: modeVal
        };
        return {
          ...m,
          payments: [...otherPayments, updatedPayment]
        };
      }
      return m;
    }));
    setPaidAmounts(prev => ({ ...prev, [memberKey]: paidAmountVal == null ? '' : paidAmountVal.toString() }));

    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          membershipId,
          groupId: selectedGroup.id,
          month: selectedMonth,
          status: nextStatus,
          amount: amountVal,
          paidAmount: paidAmountVal,
          paymentMode: modeVal
        })
      });

      if (!res.ok) {
        toast.error("Failed to update status on server");
        fetchGroupMembers(selectedGroup.id);
      }
    } catch (err) {
      toast.error("Connection error");
      fetchGroupMembers(selectedGroup.id);
    }
  };

  const handleSaveCustomAmount = async (userId: string, membershipId?: string) => {
    const memberKey = membershipId || userId;
    const enteredVal = parseFloat(customAmounts[memberKey]);
    if (isNaN(enteredVal) || enteredVal <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    const currentMember = members.find(m => membershipId ? m.membershipId === membershipId : m.id === userId);
    const payment = currentMember?.payments?.find((p: any) => p.month === selectedMonth);
    const liftedBefore = currentMember?.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
    const expectedTotalDue = baseInstallment(selectedGroup, !!liftedBefore) +
      arrearsIntoMonth(currentMember?.payments, selectedMonth, currentMember?.arrearsByMonth, currentMember?.totalArrears);

    // A number below the real due is a partial payment. The unpaid part moves to next month.
    const isPartialPayment = enteredVal + 0.001 < expectedTotalDue;
    const amountToSave = isPartialPayment ? expectedTotalDue : enteredVal;
    const paidAmountToSave = isPartialPayment ? enteredVal : undefined;
    const statusVal = isPartialPayment
      ? 'PENDING'
      : (payment?.status || 'PENDING');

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
          groupId: selectedGroup.id,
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
          toast.success("Due amount updated for this month!");
        }
        setEditingAmountUserId(null);
        fetchGroupMembers(selectedGroup.id);
      } else {
        toast.error("Failed to save amount");
      }
    } catch (err) {
      toast.error("Connection error");
    }
  };

  const handleSavePaidAmount = async (userId: string, membershipId?: string) => {
    const memberKey = membershipId || userId;
    const paidVal = paidAmounts[memberKey];
    if (paidVal === '' || paidVal === undefined) return;
    const paidNum = parseFloat(paidVal);
    if (isNaN(paidNum) || paidNum < 0) return;

    const currentMember = members.find(m => membershipId ? m.membershipId === membershipId : m.id === userId);
    const liftedBefore = currentMember?.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
    const expectedTotalDue = baseInstallment(selectedGroup, !!liftedBefore) +
      arrearsIntoMonth(currentMember?.payments, selectedMonth, currentMember?.arrearsByMonth, currentMember?.totalArrears);
    const typedDue = parseFloat(customAmounts[memberKey]);
    const amountVal = !isNaN(typedDue) && typedDue > 0 ? Math.max(typedDue, expectedTotalDue) : expectedTotalDue;
    const statusVal = paidNum + 0.001 >= amountVal ? 'PAID' : 'PENDING';
    const modeVal = paymentModes[memberKey] || 'CASH';

    setMembers(prev => prev.map(m => {
      if (membershipId ? m.membershipId === membershipId : m.id === userId) {
        const existingPayment = (m.payments || []).find((p: any) => p.month === selectedMonth);
        const otherPayments = (m.payments || []).filter((p: any) => p.month !== selectedMonth);
        return {
          ...m,
          payments: [...otherPayments, { ...existingPayment, month: selectedMonth, status: statusVal, amount: amountVal, paidAmount: paidNum, paymentMode: modeVal }]
        };
      }
      return m;
    }));
    setCustomAmounts(prev => ({ ...prev, [memberKey]: amountVal.toString() }));

    try {
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          membershipId,
          groupId: selectedGroup.id,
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
        fetchGroupMembers(selectedGroup.id);
      } else {
        toast.error('Failed to save paid amount');
        fetchGroupMembers(selectedGroup.id);
      }
    } catch (err) {
      toast.error('Connection error');
      fetchGroupMembers(selectedGroup.id);
    }
  };

  const handleWinnerAndDividendChange = async (winnerId: string, liftAmount: number) => {
    if (!selectedGroup) return;
    if (isNaN(liftAmount) || liftAmount <= 0) {
      toast.error("Please enter a valid lift amount first.");
      return;
    }

    // Calculate dividend and dues (No dividend flow applied)
    const dividend = 0;
    const perMemberDiscount = 0;
    const normalDue = selectedGroup.monthlyContribution;
    const discountedDue = normalDue;

    // 1. Optimistically trigger winner WhatsApp notification modal immediately
    if (winnerId !== 'none') {
      const winner = members.find((m) => (m.membershipId || m.id) === winnerId);
      if (winner) {
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'];
        const now = new Date();
        const calMonth = monthNames[now.getMonth()];
        const calYear = now.getFullYear();
        const hasChanged = selectedGroup.liftedContribution && selectedGroup.liftedContribution !== selectedGroup.monthlyContribution;
        const nextMonthDue = hasChanged ? selectedGroup.liftedContribution : selectedGroup.monthlyContribution;
        const agentName = session?.user?.name ? `\n\nRegards,\n*${session.user.name}*` : '';
        const text = `*ChitFlow Winner Announcement* 🏆\n\nDear *${winner.name}*,\n\nCongratulations! 🎉 You have successfully lifted the chit for *Month ${selectedMonth} of ${selectedGroup?.duration}* (${calMonth} ${calYear}) in the group *"${selectedGroup?.name}"* with a bid value of *₹${liftAmount.toLocaleString('en-IN')}*.\n\nKindly note that your monthly contribution from next month onwards will be *₹${nextMonthDue.toLocaleString('en-IN')}*. We appreciate your continued association and timely payments. 🙏${agentName}`;
        setWinnerMessageModal({ isOpen: true, winner, text });
      }
    }

    setSelectedWinnerId(winnerId);
    setIsApplyingDividend(true);

    try {
      // 1. Update winner in the database (Auction record)
      const res = await fetch('/api/admin/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: selectedGroup.id,
          month: selectedMonth,
          winnerId,
          prizeValue: winnerId === 'none' ? 0 : liftAmount,
          winningBid: 0,
          dividend: 0,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to update winner');
      }

      // 2. Batch update payments for all members
      const batchPayments = members.map(m => {
        const payment = m.payments?.find((p: any) => p.month === selectedMonth);
        const isCurrentWinner = winnerId !== 'none' && (m.membershipId || m.id) === winnerId;
        const hasWonBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);

        const baseDue = (isCurrentWinner || hasWonBefore)
          ? (selectedGroup.liftedContribution || selectedGroup.monthlyContribution)
          : selectedGroup.monthlyContribution;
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
            groupId: selectedGroup.id,
            month: selectedMonth,
            payments: batchPayments
          })
        });

        if (!batchRes.ok) {
          toast.error("Failed to update member dues.");
        } else {
          if (winnerId !== 'none') {
            toast.success(`Winner set! Dues applied for members.`);
          } else {
            toast.success("Winner cleared and dues reset successfully!");
          }
        }
      } else {
        toast.success("Winner updated successfully!");
      }

      fetchGroupMembers(selectedGroup.id);
    } catch (error: any) {
      toast.error(error.message || 'Connection error');
    } finally {
      setIsApplyingDividend(false);
    }
  };

  const exportToCSV = () => {
    if (!selectedGroup) return;

    const headers = ['Member Name', 'Phone', 'Chit Lifted', 'Monthly Due', 'Payment Status', 'Cycle'];

    const rows = filteredMembers.map(m => {
      const payment = m.payments?.find((p: any) => p.month === selectedMonth);
      const isPaid = payment?.status === 'PAID';
      const rowKey = m.membershipId || m.id;
      const carriedIn = arrearsIntoMonth(m.payments, selectedMonth, m.arrearsByMonth, m.totalArrears);
      const liftedBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
      const dueAmount = parseFloat(customAmounts[rowKey]) || payment?.amount || (baseInstallment(selectedGroup, !!liftedBefore) + carriedIn);
      const isWinner = selectedWinnerId === m.id || selectedWinnerId === m.membershipId;
      const hasWonBefore = m.liftedMonths && m.liftedMonths.some((month: number) => month < selectedMonth);
      const liftStatus = isWinner ? 'Winner this month' : hasWonBefore ? 'Lifted previously' : 'Not lifted';

      return [
        m.name,
        m.phone,
        liftStatus,
        dueAmount,
        isPaid ? 'PAID' : 'PENDING',
        `Month ${selectedMonth}`
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${selectedGroup.name}_Month_${selectedMonth}_Ledger.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Ledger downloaded successfully!");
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
    const carriedIn = arrearsIntoMonth(member.payments, selectedMonth, member.arrearsByMonth, member.totalArrears);
    const liftedBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
    const baseDue = baseInstallment(selectedGroup, !!liftedBefore);
    const totalDue = parseFloat(customAmounts[memberKey]) || payment?.amount || (baseDue + carriedIn);
    const typedPaid = paidAmounts[memberKey];
    const paidAmount =
      typedPaid !== undefined && typedPaid !== ''
        ? parseFloat(typedPaid)
        : (payment?.paidAmount ?? null);
    const liftedByNext = member.liftedMonths?.some((wonMonth: number) => wonMonth <= selectedMonth);
    const nextMonthBaseDue = baseInstallment(selectedGroup, !!liftedByNext);
    const totalMonths = selectedGroup?.duration;
    const dashboardUrl = `${window.location.origin}/auth/member/login`;

    const text = buildPaymentStatusWhatsAppMessage({
      memberName: member.name,
      groupName: selectedGroup?.name || 'Chit Group',
      month: selectedMonth,
      totalMonths,
      baseDue,
      carriedIn,
      totalDue,
      paidAmount,
      isPaid,
      nextMonthBaseDue,
      payments: member.payments || [],
      dashboardUrl,
    });

    openWhatsApp(phone, text);
  };

  const downloadGroupSchedulePDF = (group: any) => {
    setSchemePdfGroup(group);
  };

  const exportToPDF = (member: any) => {
    const totalMonths = selectedGroup?.duration || 10;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    // Brand name logic
    const agentName = session?.user?.name;
    const firstName = agentName ? agentName.trim().split(/\s+/)[0] : '';
    const brandName = firstName ? `${firstName.toUpperCase()} CHITFLOW` : 'CHITFLOW SYSTEM';

    // Account summary stats
    const allPayments = member.payments || [];
    const paidPayments = allPayments.filter((p: any) => p.status === 'PAID');
    const paidCount = paidPayments.length;
    const pendingCount = Math.max(0, totalMonths - paidCount);
    const totalPaid = allPayments.reduce((sum: number, p: any) => {
      if (p.paidAmount !== null && p.paidAmount !== undefined) return sum + (Number(p.paidAmount) || 0);
      return sum + (p.status === 'PAID' ? (Number(p.amount) || 0) : 0);
    }, 0);

    // Color Palette
    const primaryColor = [79, 70, 229]; // Indigo-600
    const textDark = [15, 23, 42]; // Slate-900
    const textMuted = [100, 116, 139]; // Slate-500
    const textLight = [148, 163, 184]; // Slate-400
    const bgLight = [248, 250, 252]; // Slate-50
    const borderGray = [226, 232, 240]; // Slate-200

    // 1. Top Decorative Bar
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.rect(0, 0, 210, 5, 'F');

    // 2. Modern Header Layout
    // Brand icon - Modern gradient growth chart pillars (Fintech themed)
    doc.setFillColor(165, 180, 252); // Light indigo
    doc.roundedRect(20, 19, 1.8, 4, 0.4, 0.4, 'F');
    doc.setFillColor(129, 140, 248); // Medium indigo
    doc.roundedRect(23, 17, 1.8, 6, 0.4, 0.4, 'F');
    doc.setFillColor(79, 70, 229);  // Primary indigo
    doc.roundedRect(26, 15, 1.8, 8, 0.4, 0.4, 'F');

    // Brand title
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(brandName, 31, 21.5);

    // Document header info (Right aligned)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('STATEMENT OF ACCOUNT', 190, 21.5, { align: 'right' });

    // Sub-header details
    const agentEmail = session?.user?.email || '';
    let agentPhone = (session?.user as any)?.phone || '';
    if (agentPhone.startsWith('no-phone')) {
      agentPhone = '';
    }
    const agentContact = [agentEmail, agentPhone].filter(Boolean).join('   |   ');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(`Agent: ${agentContact}`, 20, 28);

    doc.setFontSize(8);
    doc.setTextColor(textLight[0], textLight[1], textLight[2]);
    doc.text(`Issued: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`, 190, 28, { align: 'right' });

    // Thin header divider
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.25);
    doc.line(20, 32, 190, 32);

    // 3. Consolidated Modern Summary Block
    const summaryY = 37;
    const summaryHeight = 30;
    const summaryWidth = 170;

    doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.roundedRect(20, summaryY, summaryWidth, summaryHeight, 3, 3, 'FD');

    // Column 1: Member Info
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('MEMBER DETAILS', 26, summaryY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text(member.name || 'N/A', 26, summaryY + 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(member.phone || member.mobile || 'N/A', 26, summaryY + 18.5);

    // Column 2: Chit Scheme
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('CHIT SCHEME DETAILS', 85, summaryY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text(selectedGroup?.name || 'N/A', 85, summaryY + 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(`Pool Value: Rs. ${(selectedGroup?.totalAmount || 0).toLocaleString('en-IN')}`, 85, summaryY + 18.5);
    doc.text(`Duration: ${totalMonths} Months`, 85, summaryY + 24.5);

    // Column 3: Account Status
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('ACCOUNT STATUS', 142, summaryY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(21, 128, 61); // Green-700
    doc.text(`${paidCount} / ${totalMonths} Paid`, 142, summaryY + 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(`Total Paid: Rs. ${totalPaid.toLocaleString('en-IN')}`, 142, summaryY + 18.5);

    if (pendingCount > 0) {
      doc.setTextColor(185, 28, 28); // Red-700
      doc.setFont('helvetica', 'bold');
      doc.text(`Pending: ${pendingCount} Months`, 142, summaryY + 24.5);
    } else {
      doc.setTextColor(21, 128, 61); // Green-700
      doc.setFont('helvetica', 'bold');
      doc.text(`Fully Up-to-Date`, 142, summaryY + 24.5);
    }

    // 4. Modern Table Layout (A4 optimized)
    let y = 78;
    const tableHeaderHeight = 9;
    const tableStartX = 20;
    const tableWidth = 170;

    // Header background (Slate-100)
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(tableStartX, y - 5, tableWidth, tableHeaderHeight, 1.5, 1.5, 'F');

    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('CYCLE MONTH', 26, y + 1);
    doc.text('DUE AMOUNT (INR)', 85, y + 1);
    doc.text('PAYMENT STATUS', 184, y + 1, { align: 'right' });

    y += 8.5;
    let pageNum = 1;

    // Render Rows Loop
    for (let m = 1; m <= totalMonths; m++) {
      const payment = member.payments?.find((p: any) => p.month === m);
      const isPaid = payment?.status === 'PAID';

      let amountVal = payment?.amount;
      if (amountVal === undefined) {
        const hasWonBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < m);
        amountVal = hasWonBefore
          ? (selectedGroup?.liftedContribution || selectedGroup?.monthlyContribution)
          : selectedGroup?.monthlyContribution;
      }

      // Pagination Break (A4 limit at y = 270)
      if (y > 270) {
        // Draw page footer before transition
        doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
        doc.setLineWidth(0.2);
        doc.line(20, 282, 190, 282);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(textLight[0], textLight[1], textLight[2]);
        doc.text('System generated statement. Securely processed by ChitFlow.', 105, 287, { align: 'center' });
        doc.text(`Page ${pageNum}`, 190, 287, { align: 'right' });

        doc.addPage();
        pageNum++;

        // Top decorative bar
        doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
        doc.rect(0, 0, 210, 5, 'F');

        doc.setTextColor(textDark[0], textDark[1], textDark[2]);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(`${brandName} - STATEMENT OF ACCOUNT (Contd.)`, 20, 15);

        y = 25;

        // Draw Table Header on New Page
        doc.setFillColor(241, 245, 249);
        doc.roundedRect(tableStartX, y - 5, tableWidth, tableHeaderHeight, 1.5, 1.5, 'F');
        doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.text('CYCLE MONTH', 26, y + 1);
        doc.text('DUE AMOUNT (INR)', 85, y + 1);
        doc.text('PAYMENT STATUS', 184, y + 1, { align: 'right' });

        y += 8.5;
      }

      // Zebra striping for rows
      if (m % 2 !== 0) {
        doc.setFillColor(bgLight[0], bgLight[1], bgLight[2]);
        doc.rect(20.1, y - 4, 169.8, 8.5, 'F');
      }

      // Soft horizontal separator between rows (No vertical lines for clean aesthetic)
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.2);
      doc.line(20, y + 4.5, 190, y + 4.5);

      // Print Row Text
      doc.setTextColor(textDark[0], textDark[1], textDark[2]);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`Month ${m}`, 26, y + 1.2);
      doc.text(`Rs. ${amountVal.toLocaleString('en-IN')}`, 85, y + 1.2);

      // Draw Capsule Status Badge (Right aligned)
      const badgeW = 20;
      const badgeH = 5.2;
      const badgeX = 184 - badgeW;
      const badgeY = y - 2;

      if (isPaid) {
        doc.setFillColor(220, 252, 231); // green-100
        doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.5, 1.5, 'F');
        doc.setTextColor(21, 128, 61); // green-700
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text('PAID', badgeX + (badgeW / 2), badgeY + 3.7, { align: 'center' });
      } else {
        doc.setFillColor(254, 226, 226); // red-100
        doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.5, 1.5, 'F');
        doc.setTextColor(185, 28, 28); // red-700
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text('PENDING', badgeX + (badgeW / 2), badgeY + 3.7, { align: 'center' });
      }

      y += 8.5;
    }

    // Final Page Footer
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.2);
    doc.line(20, 282, 190, 282);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(textLight[0], textLight[1], textLight[2]);
    doc.text('System generated statement. Securely processed by ChitFlow.', 105, 287, { align: 'center' });
    doc.text(`Page ${pageNum}`, 190, 287, { align: 'right' });

    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${member.name.replace(/\s+/g, '_')}_Chit_Statement.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Statement PDF exported successfully!");
  };

  // Sync custom amounts on month change
  useEffect(() => {
    if (selectedGroup && members.length > 0) {
      const amounts: { [userId: string]: string } = {};
      const paid: { [userId: string]: string } = {};
      const modes: { [userId: string]: 'CASH' | 'UPI' | 'BANK' } = {};
      members.forEach(m => {
        const key = m.membershipId || m.id;
        const payment = m.payments?.find((p: any) => p.month === selectedMonth);
        const liftedBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
        const carried = arrearsIntoMonth(m.payments, selectedMonth, m.arrearsByMonth, m.totalArrears);
        const computed = baseInstallment(selectedGroup, liftedBefore) + carried;
        const due = payment?.paidAmount != null
          ? payment.amount
          : Math.max(payment?.amount || 0, computed);
        amounts[key] = due.toString();
        paid[key] = payment?.paidAmount != null ? payment.paidAmount.toString() : '';
        modes[key] = payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH';
      });
      setCustomAmounts(amounts);
      setPaidAmounts(paid);
      setPaymentModes(modes);

      // Sync local chit lift winner
      const currentWinner = members.find(m => m.liftedMonths?.includes(selectedMonth));
      if (currentWinner) {
        setSelectedWinnerId(currentWinner.membershipId || currentWinner.id);
        const liftDetails = currentWinner.lifts?.find((l: any) => l.month === selectedMonth);
        setLiftAmountInput(liftDetails?.prizeValue ? liftDetails.prizeValue.toString() : '');
      } else {
        setSelectedWinnerId('none');
        // Pre-fill lift amount using the exact schedule calculation for this month
        if (selectedGroup) {
          try {
            const schedule = generateChitSchedule({
              calculationType: selectedGroup.calculationType || 'VARIATION_1',
              totalAmount: selectedGroup.totalAmount,
              duration: selectedGroup.duration,
              monthlyContribution: selectedGroup.monthlyContribution,
              liftedContribution: selectedGroup.liftedContribution,
              startBid: selectedGroup.startBid,
              startDate: selectedGroup.startDate,
              commissionPct: selectedGroup.commissionPct || 5,
              manualSchedule: selectedGroup.manualSchedule || null,
            });
            const monthRow = schedule.rows.find(r => r.month === selectedMonth);
            const liftAmt = monthRow ? monthRow.bidAmount : selectedGroup.totalAmount;
            setLiftAmountInput(String(liftAmt ?? ''));
          } catch (e) {
            setLiftAmountInput(String(selectedGroup.totalAmount ?? ''));
          }
        } else {
          setLiftAmountInput('');
        }
      }
    }
  }, [selectedMonth, members, selectedGroup]);

  // Global analytics computed from all groups
  const globalStats = (() => {
    const totalGroups = groups.length;
    const totalFunds = groups.reduce((sum: number, g: any) => sum + (g.totalAmount || 0), 0);
    const totalMembers = groups.reduce((sum: number, g: any) => sum + (g._count?.members || 0), 0);
    // Avg fill rate per group, capped at 100%
    const avgFillRate = totalGroups > 0
      ? Math.min(
        Math.round(
          groups.reduce((sum: number, g: any) => {
            const cap = g.membersLimit || 1;
            return sum + Math.min((g._count?.members || 0) / cap, 1);
          }, 0) / totalGroups * 100
        ),
        100
      )
      : 0;
    return { totalGroups, totalFunds, totalMembers, fillRate: avgFillRate };
  })();

  // Computations
  const filteredGroups = groups.filter(g =>
    g.name.toLowerCase().includes(groupSearchQuery.toLowerCase()) ||
    g.totalAmount.toString().includes(groupSearchQuery) ||
    g.monthlyContribution.toString().includes(groupSearchQuery)
  );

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

  const stats = (() => {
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
        totalCollected += Number(payment.amount) || selectedGroup?.monthlyContribution || 0;
      }
    });

    const pendingCount = members.length - paidCount;

    return {
      totalMembers: members.length,
      paidCount,
      pendingCount,
      totalCollected
    };
  })();

  const openEditGroupModal = (group: any) => {
    setEditingGroup(group);
    setGroupCalcType(group.calculationType || 'VARIATION_1');
    setGroupFormData({
      name: group.name,
      totalValue: group.totalAmount.toString(),
      membersLimit: group.membersLimit.toString(),
      durationMonths: group.duration.toString(),
      monthlyContribution: group.monthlyContribution.toString(),
      liftedContribution: (group.liftedContribution ?? group.monthlyContribution).toString(),
      startBid: (group.startBid ?? '').toString(),
      commissionPct: (group.commissionPct ?? 5).toString()
    });
    setGroupErrors({});
    setIsGroupModalOpen(true);
  };

  const openCreateGroupModal = () => {
    setEditingGroup(null);
    setGroupCalcType('VARIATION_1');
    setGroupFormData({
      name: '',
      totalValue: '',
      membersLimit: '',
      durationMonths: '',
      monthlyContribution: '',
      liftedContribution: '',
      startBid: '',
      commissionPct: '5'
    });
    setGroupErrors({});
    setIsGroupModalOpen(true);
  };

  const handleCreateGroupViaModal = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmittingGroup(true);
    const formData = new FormData(e.currentTarget);
    let manualSchedule: unknown = null;
    const rawSchedule = formData.get('manualSchedule');
    if (typeof rawSchedule === 'string' && rawSchedule) {
      try {
        manualSchedule = JSON.parse(rawSchedule);
      } catch {
        manualSchedule = null;
      }
    }
    const payload = {
      name: formData.get('name'),
      totalValue: formData.get('totalValue'),
      membersLimit: formData.get('membersLimit'),
      durationMonths: formData.get('durationMonths'),
      monthlyContribution: formData.get('monthlyContribution'),
      liftedContribution: formData.get('liftedContribution'),
      calculationType: formData.get('calculationType'),
      startBid: formData.get('startBid'),
      commissionPct: formData.get('commissionPct'),
      dueDay: formData.get('dueDay'),
      manualSchedule,
    };
    try {
      const method = editingGroup ? 'PUT' : 'POST';
      const body = editingGroup ? { id: editingGroup.id, ...payload } : payload;
      const res = await fetch('/api/groups', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        toast.success(editingGroup ? 'Group updated!' : 'Group created successfully!');
        setIsGroupModalOpen(false);
        setEditingGroup(null);
        fetchGroups();
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to save group');
      }
    } catch {
      toast.error('Connection failed');
    } finally {
      setIsSubmittingGroup(false);
    }
  };

  return (
    <AdminLayout>
      <PageWrapper>
        <div className="space-y-5 sm:space-y-6 pb-8 sm:pb-10 min-w-0">

          {/* ---------------- GROUP CATALOG WORKSPACE (No group selected) ---------------- */}
          <AnimatePresence mode="wait">
            {!selectedGroup ? (
              <motion.div
                key="catalog"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-5 sm:space-y-6"
              >
                {/* Mobile Compact Catalog Header */}
                <div className="flex items-center justify-between gap-3 lg:hidden">
                  <div>
                    <h1 className="text-xl font-extrabold tracking-tight text-[#181A20]">
                      My Chit Groups
                    </h1>
                    <p className="text-xs font-semibold text-[#686B78]">
                      Tap a group to collect or track dues
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateGroupModal}
                    className="h-9 px-4 rounded-full bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shadow-[#FF5200]/20 shrink-0 cursor-pointer"
                  >
                    <Plus size={15} />
                    New
                  </button>
                </div>

                {/* Mobile Compact 3-Metric Strip */}
                {!isLoadingGroups && groups.length > 0 && (
                  <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-[20px] bg-white border border-[#ECEEF2] p-3.5 text-center shadow-xs lg:hidden">
                    <div className="pr-2">
                      <p className="text-[11px] font-bold text-[#686B78]">Groups</p>
                      <p className="text-sm font-extrabold text-[#181A20] mt-0.5 tabular-nums">{globalStats.totalGroups}</p>
                    </div>
                    <div className="px-2">
                      <p className="text-[11px] font-bold text-[#686B78]">Members</p>
                      <p className="text-sm font-extrabold text-[#181A20] mt-0.5 tabular-nums">{globalStats.totalMembers}</p>
                    </div>
                    <div className="pl-2">
                      <p className="text-[11px] font-bold text-[#686B78]">Pool</p>
                      <p className="text-sm font-extrabold text-[#FF5200] mt-0.5 tabular-nums truncate">{formatCurrency(globalStats.totalFunds)}</p>
                    </div>
                  </div>
                )}

                {/* Desktop Catalog Clean White Header */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="hidden lg:flex rounded-[22px] bg-white border border-[#ECEEF2] p-6 items-center justify-between gap-4 shadow-[0_2px_10px_rgba(17,24,39,0.03)]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3EC] px-3 py-1 text-[11px] font-extrabold text-[#FF5200]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF5200]" />
                      Agent Workspace
                    </span>
                    <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-[#181A20]">
                      Groups &amp; Payments
                    </h1>
                    <p className="text-[#686B78] mt-1 text-sm font-medium max-w-xl">
                      Manage chit groups, collect monthly installments, and notify members in one tap.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateGroupModal}
                    className="h-12 px-5 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98] shrink-0 cursor-pointer"
                  >
                    <Plus size={18} />
                    New Group
                  </button>
                </motion.div>

                {/* --- Desktop Global Analytics Cards --- */}
                {!isLoadingGroups && groups.length > 0 && (
                  <div className="hidden lg:grid grid-cols-4 gap-3">
                    <AdminStatCard label="Total groups" value={globalStats.totalGroups} icon={Layers} tone="orange" delay={0.04} />
                    <AdminStatCard label="Total members" value={globalStats.totalMembers} icon={Users} tone="white" delay={0.08} />
                    <AdminStatCard label="Funds managed" value={formatCurrency(globalStats.totalFunds)} icon={IndianRupee} tone="orange" delay={0.12} />
                    <AdminStatCard label="Fill rate" value={`${globalStats.fillRate}%`} icon={Percent} tone="white" delay={0.16} />
                  </div>
                )}

                {/* Groups Grid */}
                {isLoadingGroups ? (
                  <GroupsCatalogSkeleton />
                ) : groups.length === 0 ? (
                  <div className="border-2 border-dashed border-[#ECEEF2] rounded-[22px] p-12 sm:p-16 text-center space-y-3 bg-white shadow-xs">
                    <div className="w-14 h-14 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mx-auto">
                      <Layers size={28} />
                    </div>
                    <h3 className="text-lg font-extrabold text-[#181A20]">No active chit groups</h3>
                    <p className="text-[#686B78] text-sm max-w-sm mx-auto leading-relaxed">
                      You haven&apos;t created any groups yet. Tap &ldquo;New Group&rdquo; above to launch your first chit group.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Groups Search Bar */}
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#686B78]">
                        <Search size={17} />
                      </span>
                      <input
                        type="text"
                        value={groupSearchQuery}
                        onChange={(e) => setGroupSearchQuery(e.target.value)}
                        placeholder="Search groups by name, pool size, or monthly amount..."
                        className="w-full h-12 pl-11 pr-16 rounded-2xl border border-[#ECEEF2] bg-white focus:outline-none focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 text-sm font-semibold text-[#181A20] placeholder:text-slate-400 transition-all shadow-xs"
                      />
                      {groupSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setGroupSearchQuery('')}
                          className="absolute inset-y-0 right-0 pr-4 flex items-center text-xs font-extrabold text-[#FF5200] hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {filteredGroups.length === 0 ? (
                      <div className="text-center py-12 bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs">
                        <p className="text-[#686B78] font-semibold text-sm">No chit groups matched &quot;{groupSearchQuery}&quot;</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {filteredGroups.map((group, idx) => {
                          const memberCount = group._count?.members || 0;
                          const limit = group.membersLimit || 1;
                          const fillPct = Math.min(Math.round((memberCount / limit) * 100), 100);
                          const isFull = memberCount >= limit;

                          return (
                            <motion.div
                              key={group.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.04 + idx * 0.03 }}
                              className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] hover:shadow-md hover:border-[#FFD9C4] transition-all duration-200 flex flex-col overflow-hidden group"
                            >
                              <div className="p-4 sm:p-5 flex-1 flex flex-col">
                                <div className="flex items-start justify-between gap-2 mb-3.5">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-11 h-11 rounded-2xl bg-[#FFF3EC] border border-[#FFD9C4] flex items-center justify-center text-[#FF5200] font-extrabold text-base shrink-0">
                                      {group.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <h3 className="text-base sm:text-lg font-extrabold text-[#181A20] truncate leading-tight">
                                        {group.name}
                                      </h3>
                                      <span
                                        className={cn(
                                          'inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold',
                                          isFull
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-[#FFF3EC] text-[#D94300]'
                                        )}
                                      >
                                        {memberCount}/{limit} filled
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        downloadGroupSchedulePDF(group);
                                      }}
                                      className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center transition-colors cursor-pointer"
                                      title="Download Scheme PDF"
                                    >
                                      <Download size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openEditGroupModal(group);
                                      }}
                                      className="w-8 h-8 rounded-xl bg-[#F4F5F7] text-[#686B78] hover:bg-[#FFF3EC] hover:text-[#FF5200] flex items-center justify-center transition-colors cursor-pointer"
                                      title="Edit"
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setGroupToDelete(group);
                                      }}
                                      className="w-8 h-8 rounded-xl bg-[#F4F5F7] text-[#686B78] hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                                      title="Delete"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] p-3 mt-auto">
                                  <div>
                                    <p className="text-[10px] font-bold text-[#686B78] uppercase">Pool</p>
                                    <p className="text-xs sm:text-sm font-extrabold text-[#181A20] tabular-nums mt-0.5 truncate">
                                      {formatCurrency(group.totalAmount)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold text-[#686B78] uppercase">Monthly</p>
                                    <p className="text-xs sm:text-sm font-extrabold text-[#181A20] tabular-nums mt-0.5 truncate">
                                      {formatCurrency(group.monthlyContribution)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold text-[#686B78] uppercase">Cycle</p>
                                    <p className="text-xs sm:text-sm font-extrabold text-[#FF5200] mt-0.5">
                                      {group.duration} mo
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-3">
                                  <div className="w-full h-1.5 bg-[#F4F5F7] rounded-full overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#FF5200]"
                                      style={{ width: `${fillPct}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="px-4 pb-4 pt-0">
                                <button
                                  type="button"
                                  onClick={() => router.push('/admin/dashboard?group=' + getGroupSlug(group))}
                                  className="w-full h-10 flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#FF5200] bg-[#FFF3EC] group-hover:bg-[#FF5200] group-hover:text-white rounded-2xl transition-all cursor-pointer"
                                >
                                  Manage Group <ChevronRight size={15} />
                                </button>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ) : (

              // ---------------- SELECTED GROUP ACTIONS CONSOLE ----------------
              <motion.div
                key="group-workspace"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-4 sm:space-y-5 min-w-0"
              >
                {/* Mobile Ultra-Clean Compact Header & Tabs */}
                <div className="lg:hidden bg-white rounded-[20px] p-3 border border-[#ECEEF2] shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={goBackToGroups}
                        aria-label="All groups"
                        className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#181A20] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <ArrowLeft size={15} />
                      </button>
                      <div className="min-w-0">
                        <h1 className="text-sm font-extrabold text-[#181A20] truncate leading-tight">
                          {selectedGroup.name}
                        </h1>
                        <p className="text-[11px] font-semibold text-[#686B78] truncate tabular-nums">
                          {formatCurrency(selectedGroup.totalAmount)} · {formatCurrency(selectedGroup.monthlyContribution)}/mo · {selectedGroup.duration}m
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => downloadGroupSchedulePDF(selectedGroup)}
                      title="Download Scheme PDF"
                      aria-label="Download Scheme PDF"
                      className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Download size={14} />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 p-1 bg-[#F4F5F7] rounded-xl">
                    {(['payments', 'auction', 'members'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setActiveTab(tab)}
                        className={cn(
                          'py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer',
                          activeTab === tab ? 'bg-[#FF5200] text-white shadow-xs' : 'text-[#686B78]'
                        )}
                      >
                        {tab === 'payments' ? 'Payments' : tab === 'auction' ? 'Auction' : 'Members'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Desktop Group Header */}
                <div className="hidden lg:block bg-white rounded-[22px] p-6 border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)]">
                  <div className="flex flex-row items-center justify-between gap-4">
                    <div className="space-y-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={goBackToGroups}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#F4F5F7] border border-[#ECEEF2] text-[#181A20] text-xs font-bold hover:bg-[#FFF3EC] hover:text-[#FF5200] hover:border-[#FFD9C4] transition-all whitespace-nowrap cursor-pointer"
                        >
                          <ArrowLeft size={14} />
                          <span>All Groups</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadGroupSchedulePDF(selectedGroup)}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold hover:bg-emerald-100 transition-all whitespace-nowrap cursor-pointer"
                        >
                          <Download size={14} />
                          <span>Scheme PDF</span>
                        </button>
                      </div>

                      <div className="min-w-0 flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-[#FF5200] flex items-center justify-center text-white font-extrabold text-lg shrink-0 shadow-sm shadow-[#FF5200]/20">
                          {selectedGroup.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h1 className="text-2xl font-extrabold text-[#181A20] leading-tight tracking-tight truncate">
                            {selectedGroup.name}
                          </h1>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="text-[11px] font-bold bg-[#F4F5F7] text-[#686B78] px-2.5 py-0.5 rounded-full tabular-nums">
                              {formatCurrency(selectedGroup.totalAmount)} pool
                            </span>
                            <span className="text-[11px] font-bold bg-[#FFF3EC] text-[#FF5200] px-2.5 py-0.5 rounded-full tabular-nums">
                              {formatCurrency(selectedGroup.monthlyContribution)}/mo
                            </span>
                            <span className="text-[11px] font-bold bg-[#F4F5F7] text-[#181A20] px-2.5 py-0.5 rounded-full">
                              {selectedGroup.duration} mo
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex w-auto p-1 bg-[#F4F5F7] rounded-2xl border border-[#ECEEF2]">
                      {(['payments', 'auction', 'members'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setActiveTab(tab)}
                          className={cn(
                            'px-6 py-2.5 rounded-xl text-xs font-extrabold transition-all duration-200 cursor-pointer',
                            activeTab === tab
                              ? 'bg-[#FF5200] text-white shadow-sm'
                              : 'text-[#686B78] hover:text-[#181A20]'
                          )}
                        >
                          {tab === 'payments' ? 'Payments' : tab === 'auction' ? 'Auction' : 'Members'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* ---------------- PAYMENTS TRACKER TAB ---------------- */}
                {activeTab === 'payments' && (
                  <div className="space-y-3 sm:space-y-4">
                    {/* Mobile Clean 2-Line Month & Collection Bar (No Wrapping/Truncation) */}
                    <div className="lg:hidden bg-white rounded-[18px] border border-[#ECEEF2] px-3 py-2.5 shadow-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={selectedMonth <= 1}
                            onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                            className="w-7 h-7 rounded-lg bg-[#F4F5F7] text-[#181A20] font-extrabold text-sm flex items-center justify-center disabled:opacity-40 cursor-pointer"
                            aria-label="Previous month"
                          >
                            ‹
                          </button>
                          <span className="px-2.5 py-1 rounded-lg bg-[#FFF3EC] text-[#FF5200] text-xs font-extrabold whitespace-nowrap">
                            Month {selectedMonth}/{selectedGroup.duration}
                          </span>
                          <button
                            type="button"
                            disabled={selectedMonth >= selectedGroup.duration}
                            onClick={() => setSelectedMonth((m) => Math.min(selectedGroup.duration, m + 1))}
                            className="w-7 h-7 rounded-lg bg-[#F4F5F7] text-[#181A20] font-extrabold text-sm flex items-center justify-center disabled:opacity-40 cursor-pointer"
                            aria-label="Next month"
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
                          Collected: {formatCurrency(stats.totalCollected)}
                        </span>
                        <span className="font-semibold text-[#686B78] tabular-nums">
                          {stats.paidCount}/{stats.totalMembers} paid · {stats.pendingCount} due
                        </span>
                      </div>
                    </div>

                    <div className={cn(showMobileTools ? 'block' : 'hidden lg:block', 'bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] p-4 sm:p-5 space-y-4')}>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                        {/* Active Month Selector */}
                        <div className="flex flex-col gap-1.5">
                          <span className="text-xs font-bold text-[#181A20] flex items-center gap-1.5">
                            <Calendar size={15} className="text-[#FF5200]" /> Active month
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={selectedMonth <= 1}
                              onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                              className="w-10 h-11 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-[#181A20] font-extrabold text-sm flex items-center justify-center disabled:opacity-40 hover:bg-slate-100 cursor-pointer shrink-0"
                              aria-label="Previous month"
                            >
                              ‹
                            </button>
                            <div className="flex-1 min-w-0">
                              <CustomSelect
                                value={String(selectedMonth)}
                                onChange={(val) => setSelectedMonth(Number(val))}
                                options={Array.from({ length: selectedGroup.duration }, (_, i) => ({
                                  value: String(i + 1),
                                  label: `Month ${i + 1}`,
                                }))}
                              />
                            </div>
                            <button
                              type="button"
                              disabled={selectedMonth >= selectedGroup.duration}
                              onClick={() => setSelectedMonth((m) => Math.min(selectedGroup.duration, m + 1))}
                              className="w-10 h-11 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-[#181A20] font-extrabold text-sm flex items-center justify-center disabled:opacity-40 hover:bg-slate-100 cursor-pointer shrink-0"
                              aria-label="Next month"
                            >
                              ›
                            </button>
                          </div>
                        </div>

                        {/* Lifted Amount Input */}
                        <div className="flex flex-col gap-1.5">
                          <span className="text-xs font-bold text-[#181A20] flex items-center gap-1.5">
                            <IndianRupee size={15} className="text-[#FF5200]" /> Lifted Amount (₹)
                          </span>
                          <div className="relative flex items-center">
                            <span className="absolute left-3.5 text-xs font-extrabold text-[#686B78] pointer-events-none">₹</span>
                            <input
                              type="number"
                              value={liftAmountInput}
                              onChange={(e) => setLiftAmountInput(e.target.value)}
                              placeholder="Enter prize payout"
                              className="w-full h-11 pl-8 pr-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-bold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Winner Selection dropdown */}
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
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-extrabold text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                        >
                          <Download size={15} />
                          <span>CSV</span>
                        </button>
                        <button
                          type="button"
                          disabled={isReminding || !selectedGroup || stats.pendingCount === 0}
                          onClick={async () => {
                            if (!selectedGroup) return;
                            setIsReminding(true);
                            try {
                              const res = await fetch('/api/admin/notifications/remind-unpaid', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ groupId: selectedGroup.id, month: selectedMonth }),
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
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-xs sm:text-sm font-extrabold text-white shadow-sm shadow-[#FF5200]/20 disabled:opacity-50 transition-all cursor-pointer"
                        >
                          {isReminding ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                          <span>Remind {stats.pendingCount || ''}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsQueueOpen(true)}
                          disabled={!selectedGroup || stats.pendingCount === 0}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-xs sm:text-sm font-extrabold text-white disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <MessageCircle size={15} />
                          <span>WA Queue</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsMatrixOpen(true)}
                          disabled={!selectedGroup || members.length === 0}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#FFF3EC] border border-[#FFD9C4] text-xs sm:text-sm font-extrabold text-[#FF5200] hover:bg-[#FFE6D6] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Grid3X3 size={15} />
                          <span>Matrix</span>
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
                          className="col-span-2 sm:col-span-1 flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] hover:bg-[#F4F5F7] text-xs sm:text-sm font-bold text-[#181A20] transition-colors cursor-pointer"
                        >
                          <Copy size={15} />
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>

                    <div className="hidden lg:grid grid-cols-4 gap-3">
                      <AdminMetricCard label="Enrolled" value={stats.totalMembers} icon={Users} iconClassName="bg-[#FFF3EC] text-[#FF5200]" delay={0.04} />
                      <AdminMetricCard label="Paid" value={stats.paidCount} icon={CheckCircle2} iconClassName="bg-emerald-50 text-emerald-700" delay={0.08} />
                      <AdminMetricCard label="Pending" value={stats.pendingCount} icon={Clock} iconClassName="bg-[#FFF3EC] text-[#D94300]" delay={0.12} />
                      <AdminMetricCard label={`Collected M${selectedMonth}`} value={formatCurrency(stats.totalCollected)} icon={IndianRupee} iconClassName="bg-[#FFF3EC] text-[#FF5200]" delay={0.16} />
                    </div>

                    {/* Search & Filter Toolbar */}
                    <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3.5 rounded-[22px] border border-[#ECEEF2] shadow-xs">
                      <div className="relative w-full sm:max-w-xs">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={15} />
                        <input
                          type="text"
                          placeholder="Search members..."
                          value={memberSearchQuery}
                          onChange={(e) => setMemberSearchQuery(e.target.value)}
                          className="w-full h-10 pl-10 pr-12 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-xs font-semibold text-[#181A20] focus:outline-none focus:bg-white focus:border-[#FF5200]"
                        />
                        {memberSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setMemberSearchQuery('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-extrabold text-[#FF5200]"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div className="flex bg-[#F4F5F7] p-1 rounded-2xl w-full sm:w-auto gap-1">
                        <button
                          type="button"
                          onClick={() => setPaymentFilter('ALL')}
                          className={cn(
                            'flex-1 sm:flex-initial h-8 px-3.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                            paymentFilter === 'ALL'
                              ? 'bg-[#FF5200] text-white shadow-xs'
                              : 'text-[#686B78] hover:text-[#181A20]'
                          )}
                        >
                          All ({members.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentFilter('PAID')}
                          className={cn(
                            'flex-1 sm:flex-initial h-8 px-3.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                            paymentFilter === 'PAID'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-[#686B78] hover:text-[#181A20]'
                          )}
                        >
                          Paid ({members.filter((m) => m.payments?.some((p: any) => p.month === selectedMonth && p.status === 'PAID')).length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentFilter('PENDING')}
                          className={cn(
                            'flex-1 sm:flex-initial h-8 px-3.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap',
                            paymentFilter === 'PENDING'
                              ? 'bg-[#FF5200] text-white shadow-xs'
                              : 'text-[#686B78] hover:text-[#181A20]'
                          )}
                        >
                          Pending ({members.filter((m) => !m.payments?.some((p: any) => p.month === selectedMonth && p.status === 'PAID')).length})
                        </button>
                      </div>
                    </div>

                    {/* Clean Desktop Zero-Scroll Ledger */}
                    <div className="hidden lg:block bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs overflow-hidden">
                      <div className="flex items-center justify-between px-4 xl:px-5 py-3 border-b border-slate-100 bg-[#F8F9FB] text-[11px] font-extrabold uppercase tracking-wider text-[#686B78]">
                        <span>Member</span>
                        <span>Due · Paid · Mode · Actions</span>
                      </div>

                      {isLoadingMembers ? (
                        <div className="p-4">
                          <PaymentsTableSkeleton rows={4} />
                        </div>
                      ) : members.length === 0 ? (
                        <div className="py-16 text-center text-sm font-semibold text-[#686B78]">
                          No members in this group yet
                        </div>
                      ) : filteredMembers.length === 0 ? (
                        <div className="py-16 text-center text-sm font-semibold text-[#686B78]">
                          No members match the selected filter
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {filteredMembers.map((member) => {
                            const payment = member.payments?.find((p: any) => p.month === selectedMonth);
                            const isPaid = payment?.status === 'PAID';
                            const rowKey = member.membershipId || member.id;
                            const carriedIn = arrearsIntoMonth(member.payments, selectedMonth, member.arrearsByMonth, member.totalArrears);
                            const liftedBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
                            const baseAmt = baseInstallment(selectedGroup, !!liftedBefore);
                            const computedDue = baseAmt + carriedIn;
                            const dbValue = payment?.paidAmount != null
                              ? payment.amount
                              : Math.max(payment?.amount || 0, computedDue);
                            const currentInputValue = customAmounts[rowKey] !== undefined ? customAmounts[rowKey] : dbValue.toString();
                            const isWinner = member.liftedMonths?.includes(selectedMonth);
                            const currentPaidValue = paidAmounts[rowKey] !== undefined
                              ? paidAmounts[rowKey]
                              : (payment?.paidAmount != null ? payment.paidAmount.toString() : '');
                            const dueValue = parseFloat(currentInputValue || '0');
                            const paidNum = parseFloat(currentPaidValue || '0');
                            const isPartial = !isPaid && paidNum > 0;
                            const activeMode = paymentModes[rowKey] || (payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH');
                            const nextMode: 'CASH' | 'UPI' | 'BANK' = activeMode === 'CASH' ? 'UPI' : activeMode === 'UPI' ? 'BANK' : 'CASH';

                            return (
                              <div
                                key={rowKey}
                                className="px-4 xl:px-5 py-3 hover:bg-[#F8F9FB] transition-colors flex items-center justify-between gap-3"
                              >
                                {/* Member Identity & Inline Status Chips */}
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
                                          'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap',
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
                                      {carriedIn > 0 && (
                                        <span className="text-[11px] font-extrabold text-[#FF5200]">
                                          +₹{carriedIn.toLocaleString('en-IN')} prev due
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

                                {/* Inputs, Mode & Action Buttons */}
                                <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
                                  <div className="relative flex items-center" title="Total Due (₹)">
                                    <span className="absolute left-2 text-[11px] font-extrabold text-[#686B78] pointer-events-none">₹</span>
                                    <input
                                      type="number"
                                      value={currentInputValue}
                                      onChange={(e) => setCustomAmounts({ ...customAmounts, [rowKey]: e.target.value })}
                                      onBlur={() => handleSaveCustomAmount(member.id, member.membershipId)}
                                      placeholder={selectedGroup.monthlyContribution.toString()}
                                      aria-label="Total due amount"
                                      className={cn(
                                        'w-[84px] xl:w-24 h-9 pl-5 pr-1.5 rounded-xl border text-xs font-extrabold tabular-nums focus:outline-none focus:ring-2',
                                        liftedBefore
                                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-700 focus:ring-emerald-500/20'
                                          : isWinner
                                            ? 'border-amber-300 bg-amber-50/70 text-amber-700 focus:ring-amber-500/20'
                                            : 'border-[#E2E5EC] bg-white text-[#181A20] focus:border-[#FF5200] focus:ring-[#FF5200]/15'
                                      )}
                                    />
                                  </div>

                                  <div className="relative flex items-center" title="Amount Paid (₹)">
                                    <span className="absolute left-2 text-[11px] font-extrabold text-[#686B78] pointer-events-none">₹</span>
                                    <input
                                      type="number"
                                      value={currentPaidValue}
                                      placeholder="Paid"
                                      aria-label="Amount paid"
                                      onChange={(e) => setPaidAmounts((prev) => ({ ...prev, [rowKey]: e.target.value }))}
                                      onBlur={() => handleSavePaidAmount(member.id, member.membershipId)}
                                      className={cn(
                                        'w-[84px] xl:w-24 h-9 pl-5 pr-1.5 rounded-xl border text-xs font-extrabold tabular-nums focus:outline-none focus:ring-2',
                                        currentPaidValue && paidNum + 0.001 >= dueValue
                                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 focus:ring-emerald-500/20'
                                          : isPartial
                                            ? 'border-[#FFD9C4] bg-[#FFF3EC] text-[#FF5200] focus:ring-[#FF5200]/20'
                                            : 'border-[#E2E5EC] bg-white text-[#181A20] focus:border-[#FF5200] focus:ring-[#FF5200]/15'
                                      )}
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    title="Switch payment mode (CASH / UPI / BANK)"
                                    onClick={() => setPaymentModes((prev) => ({ ...prev, [rowKey]: nextMode }))}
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
                                      'h-9 text-xs font-extrabold px-3 rounded-xl border transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0',
                                      isPaid
                                        ? 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100'
                                        : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                                    )}
                                  >
                                    {isPaid ? 'Pending' : payment?.utrNumber ? 'Verify' : 'Mark Paid'}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => sendWhatsAppStatusMessage(member)}
                                    title={isPaid ? 'Send WhatsApp Receipt' : 'Send WhatsApp Reminder'}
                                    className="w-9 h-9 rounded-xl bg-[#25D366]/12 text-[#128C7E] hover:bg-[#25D366]/20 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                  >
                                    <MessageCircle size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => exportToPDF(member)}
                                    title="Export PDF Statement"
                                    className="w-9 h-9 rounded-xl border border-[#ECEEF2] text-[#686B78] hover:bg-[#F4F5F7] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                  >
                                    <Download size={15} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Mobile Swiggy Payment Cards */}
                    <div className="grid grid-cols-1 gap-3 lg:hidden">
                      {isLoadingMembers ? (
                        <PaymentsTableSkeleton rows={5} />
                      ) : members.length === 0 ? (
                        <div className="py-16 text-center bg-white rounded-[22px] border border-[#ECEEF2] text-sm font-semibold text-[#686B78]">
                          No members in this group yet
                        </div>
                      ) : filteredMembers.length === 0 ? (
                        <div className="py-16 text-center bg-white rounded-[22px] border border-[#ECEEF2] text-sm font-semibold text-[#686B78]">
                          No members match the selected filter
                        </div>
                      ) : (
                        filteredMembers.map((member) => {
                          const payment = member.payments?.find((p: any) => p.month === selectedMonth);
                          const isPaid = payment?.status === 'PAID';
                          const rowKey = member.membershipId || member.id;
                          const carriedIn = arrearsIntoMonth(member.payments, selectedMonth, member.arrearsByMonth, member.totalArrears);
                          const liftedBefore = member.liftedMonths?.some((wonMonth: number) => wonMonth < selectedMonth);
                          const baseAmt = baseInstallment(selectedGroup, !!liftedBefore);
                          const computedDue = baseAmt + carriedIn;
                          const dbValue = payment?.paidAmount != null
                            ? payment.amount
                            : Math.max(payment?.amount || 0, computedDue);
                          const currentInputValue = customAmounts[rowKey] !== undefined ? customAmounts[rowKey] : dbValue.toString();
                          const currentPaidValue = paidAmounts[rowKey] !== undefined
                            ? paidAmounts[rowKey]
                            : (payment?.paidAmount != null ? payment.paidAmount.toString() : '');
                          const isPartial = !isPaid && parseFloat(currentPaidValue || '0') > 0;
                          const isWinner = member.liftedMonths?.includes(selectedMonth);
                          const hasWonBefore = liftedBefore;

                          return (
                            <div
                              key={rowKey}
                              className={cn(
                                'bg-white p-4 rounded-[22px] border shadow-xs space-y-3.5',
                                hasWonBefore
                                  ? 'border-emerald-200'
                                  : isWinner
                                    ? 'border-amber-300'
                                    : 'border-[#ECEEF2]'
                              )}
                            >
                              {/* Member Identity & Status */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] text-sm font-extrabold flex items-center justify-center shrink-0">
                                    {member.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-extrabold text-[#181A20] truncate">{member.name}</p>
                                    <p className="text-xs text-[#686B78] font-semibold">{member.phone}</p>
                                  </div>
                                </div>

                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 border',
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

                              {/* Winner / Arrears Chips */}
                              {((member.liftedMonths && member.liftedMonths.length > 0) || isWinner || carriedIn > 0) && (
                                <div className="flex flex-wrap gap-1.5">
                                  {member.liftedMonths && member.liftedMonths.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                                      🏆 Lifted M{member.liftedMonths.join(', M')}
                                    </span>
                                  )}
                                  {isWinner && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900">
                                      Winner this month
                                    </span>
                                  )}
                                  {carriedIn > 0 && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFF3EC] text-[#FF5200] border border-[#FFD9C4]">
                                      ₹{baseAmt.toLocaleString('en-IN')} + ₹{carriedIn.toLocaleString('en-IN')} prev due
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Clean 2-Column Numeric Inputs */}
                              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                                <div className="space-y-1">
                                  <span className="text-[11px] font-bold text-[#686B78] block">Total due (₹)</span>
                                  <div className="relative flex items-center">
                                    <span className="absolute left-3 text-xs font-extrabold text-[#686B78] pointer-events-none">₹</span>
                                    <input
                                      type="number"
                                      value={currentInputValue}
                                      onChange={(e) => setCustomAmounts({ ...customAmounts, [rowKey]: e.target.value })}
                                      onBlur={() => handleSaveCustomAmount(member.id, member.membershipId)}
                                      placeholder={selectedGroup.monthlyContribution.toString()}
                                      className={cn(
                                        'w-full h-11 pl-7 pr-3 rounded-2xl border text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2',
                                        hasWonBefore
                                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-700 focus:ring-emerald-500/20'
                                          : isWinner
                                            ? 'border-amber-300 bg-amber-50/70 text-amber-700 focus:ring-amber-500/20'
                                            : 'border-[#E2E5EC] bg-[#F8F9FB] text-[#181A20] focus:bg-white focus:border-[#FF5200]'
                                      )}
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <span className="text-[11px] font-bold text-[#686B78] block">Amt paid (₹)</span>
                                  <div className="relative flex items-center">
                                    <span className="absolute left-3 text-xs font-extrabold text-[#686B78] pointer-events-none">₹</span>
                                    <input
                                      type="number"
                                      value={currentPaidValue}
                                      placeholder="0"
                                      onChange={(e) => setPaidAmounts((prev) => ({ ...prev, [rowKey]: e.target.value }))}
                                      onBlur={() => handleSavePaidAmount(member.id, member.membershipId)}
                                      className="w-full h-11 pl-7 pr-3 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-extrabold tabular-nums text-[#181A20] focus:outline-none focus:bg-white focus:border-[#FF5200]"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Payment Mode Selector & UTR Notice */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="inline-flex bg-[#F4F5F7] p-0.5 rounded-xl gap-0.5">
                                  {(['CASH', 'UPI', 'BANK'] as const).map((modeOption) => {
                                    const activeMode = paymentModes[rowKey] || (payment?.paymentMode === 'UPI' || payment?.paymentMode === 'BANK' ? payment.paymentMode : 'CASH');
                                    return (
                                      <button
                                        key={modeOption}
                                        type="button"
                                        onClick={() => setPaymentModes((prev) => ({ ...prev, [rowKey]: modeOption }))}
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

                              {/* Full-Width Thumb-Friendly Action Row */}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePaymentStatus(member.id, isPaid ? 'PAID' : 'PENDING', member.membershipId)}
                                  className={cn(
                                    'flex-1 h-11 px-4 rounded-2xl text-xs font-extrabold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap',
                                    isPaid
                                      ? 'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20'
                                  )}
                                >
                                  {isPaid ? 'Mark Pending' : payment?.utrNumber ? 'Verify UTR & Mark Paid' : 'Mark Paid'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => sendWhatsAppStatusMessage(member)}
                                  title={isPaid ? 'Send WhatsApp Receipt' : 'Send WhatsApp Reminder'}
                                  className="w-11 h-11 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-white transition-all flex items-center justify-center active:scale-95 shrink-0 cursor-pointer"
                                >
                                  <MessageCircle size={18} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => exportToPDF(member)}
                                  title="Export PDF Statement"
                                  className="w-11 h-11 rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] text-[#181A20] hover:bg-[#F4F5F7] transition-all flex items-center justify-center active:scale-95 shrink-0 cursor-pointer"
                                >
                                  <Download size={17} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* ---------------- AUCTION & WINNERS TAB ---------------- */}
                {activeTab === 'auction' && (
                  <GroupAuctionPanel
                    group={selectedGroup}
                    members={members}
                    selectedMonth={selectedMonth}
                    onUpdated={async () => {
                      await Promise.all([fetchGroups(), fetchGroupMembers(selectedGroup.id)]);
                    }}
                  />
                )}

                {/* ---------------- MEMBERS DIRECTORY TAB ---------------- */}
                {activeTab === 'members' && (
                  <div className="space-y-4 pb-20">
                    <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-xs overflow-hidden">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-100 bg-[#F8F9FB]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
                            <Users size={18} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-[#181A20]">Group Members</h3>
                            <p className="text-xs text-[#686B78] font-semibold">
                              {filteredMembers.length} enrolled
                              {selectedGroup?.membersLimit ? ` · ${selectedGroup.membersLimit} limit` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <div className="relative flex-1 sm:w-56">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={14} />
                            <input
                              type="text"
                              placeholder="Search name or phone"
                              value={memberSearchQuery}
                              onChange={(e) => setMemberSearchQuery(e.target.value)}
                              className="w-full h-10 pl-9 pr-3 rounded-2xl border border-[#E2E5EC] bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none text-xs font-semibold text-[#181A20]"
                            />
                          </div>
                          {members.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setIsRemoveAllModalOpen(true)}
                              title="Clear group"
                              className="h-10 w-10 sm:w-auto sm:px-3.5 rounded-2xl border border-[#ECEEF2] bg-white text-[#686B78] hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-all flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer"
                            >
                              <Trash2 size={14} />
                              <span className="hidden sm:inline">Clear</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsMemberModalOpen(true)}
                            className="h-10 px-4 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold flex items-center gap-1.5 transition-all shrink-0 shadow-sm cursor-pointer"
                          >
                            <Plus size={15} />
                            <span>Add</span>
                          </button>
                        </div>
                      </div>

                      {isLoadingMembers ? (
                        <div className="divide-y divide-slate-100">
                          {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="px-4 sm:px-5 py-4 flex items-center gap-3">
                              <div className="w-10 h-10 rounded-2xl bg-slate-100 animate-pulse" />
                              <div className="flex-1 space-y-2">
                                <div className="h-3.5 w-36 bg-slate-100 rounded animate-pulse" />
                                <div className="h-3 w-24 bg-slate-100 rounded animate-pulse" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : filteredMembers.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                          <div className="w-14 h-14 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mb-3">
                            <Users size={24} />
                          </div>
                          <h4 className="text-base font-extrabold text-[#181A20]">No members yet</h4>
                          <p className="text-xs text-[#686B78] mt-1 mb-5 max-w-[260px]">
                            {memberSearchQuery ? 'No matches for your search.' : 'Add members to start this chit group.'}
                          </p>
                          {!memberSearchQuery && (
                            <button
                              type="button"
                              onClick={() => setIsMemberModalOpen(true)}
                              className="h-11 px-5 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                            >
                              <Plus size={15} /> Add First Member
                            </button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 bg-[#F8F9FB] border-b border-slate-100">
                            <button
                              type="button"
                              onClick={() => {
                                const allIds = filteredMembers.map((m: any, i: number) => m.membershipId || `${m.id}-${i}`);
                                const allSelected = allIds.every((id: string) => selectedMembershipIds.includes(id));
                                setSelectedMembershipIds(allSelected ? [] : allIds);
                              }}
                              className="text-xs font-extrabold text-[#FF5200] hover:underline cursor-pointer"
                            >
                              {filteredMembers.every((m: any, i: number) => selectedMembershipIds.includes(m.membershipId || `${m.id}-${i}`))
                                ? 'Deselect all'
                                : 'Select all'}
                            </button>
                            <span className="text-[11px] font-bold text-[#686B78]">Tap row to select</span>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {filteredMembers.map((member: any, idx: number) => {
                              const memKey = member.membershipId || `${member.id}-${idx}`;
                              const isChecked = selectedMembershipIds.includes(memKey);
                              const hasLifted = member.liftedMonths && member.liftedMonths.length > 0;
                              const chitCount = members.filter((m: any) => m.id === member.id).length;

                              return (
                                <div
                                  key={memKey}
                                  onClick={() => {
                                    setSelectedMembershipIds((prev) =>
                                      isChecked ? prev.filter((id) => id !== memKey) : [...prev, memKey]
                                    );
                                  }}
                                  className={cn(
                                    'group flex items-center gap-3 px-4 sm:px-5 py-3.5 cursor-pointer transition-colors',
                                    isChecked ? 'bg-[#FFF8F4]' : 'hover:bg-[#F8F9FB]'
                                  )}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedMembershipIds((prev) =>
                                        isChecked ? prev.filter((id) => id !== memKey) : [...prev, memKey]
                                      );
                                    }}
                                    className={cn(
                                      'w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all',
                                      isChecked
                                        ? 'bg-[#FF5200] border-[#FF5200] text-white'
                                        : 'border-slate-300 bg-white'
                                    )}
                                    aria-label="Select member"
                                  >
                                    {isChecked && <Check size={11} strokeWidth={3} />}
                                  </button>

                                  <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] text-sm font-extrabold flex items-center justify-center shrink-0">
                                    {member.name.charAt(0).toUpperCase()}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <h4 className="text-sm font-extrabold text-[#181A20] truncate">{member.name}</h4>
                                      {hasLifted && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                                          <Trophy size={10} /> Lifted
                                        </span>
                                      )}
                                      {chitCount > 1 && (
                                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F4F5F7] text-[#181A20]">
                                          {chitCount} chits
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 text-xs text-[#686B78] font-semibold flex items-center gap-1">
                                      <Phone size={11} className="text-slate-400" />
                                      {member.phone || member.mobile || 'No phone'}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openMemberWhatsApp(member);
                                      }}
                                      className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-all flex items-center justify-center cursor-pointer"
                                      title="WhatsApp"
                                    >
                                      <MessageCircle size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditMemberModal({
                                          isOpen: true,
                                          membershipId: member.membershipId,
                                          userId: member.id,
                                          name: member.name,
                                          phone: member.phone || '',
                                          chitCount,
                                          initialChitCount: chitCount,
                                        });
                                      }}
                                      className="h-9 w-9 rounded-xl border border-[#ECEEF2] text-[#686B78] hover:text-[#FF5200] hover:bg-[#FFF3EC] transition-all flex items-center justify-center cursor-pointer"
                                      title="Edit"
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setMemberToDelete(member);
                                      }}
                                      className="h-9 w-9 rounded-xl border border-[#ECEEF2] text-[#686B78] hover:text-rose-600 hover:bg-rose-50 transition-all flex items-center justify-center cursor-pointer"
                                      title="Remove"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Floating Selection Dock above mobile bottom nav */}
                    <AnimatePresence>
                      {selectedMembershipIds.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 40, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 40, scale: 0.96 }}
                          className="fixed bottom-20 lg:bottom-8 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#181A20] text-white shadow-2xl border border-white/10"
                        >
                          <div className="flex items-center gap-2 pl-1 pr-3 border-r border-white/15">
                            <div className="w-6 h-6 rounded-lg bg-[#FF5200] flex items-center justify-center text-white font-extrabold text-xs">
                              {selectedMembershipIds.length}
                            </div>
                            <span className="text-xs font-bold">selected</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedMembershipIds([])}
                            className="h-9 px-3 rounded-xl text-xs font-bold text-slate-300 hover:bg-white/10 transition-all cursor-pointer"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsRemoveSelectedModalOpen(true)}
                            className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Trash2 size={13} />
                            Remove
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PageWrapper>

      {/* ========================================================================= */}
      {/* -------------------------- MODALS & POP-UPS -------------------------- */}
      {/* ========================================================================= */}

      <CreateGroupModal
        isOpen={isGroupModalOpen}
        onClose={() => { setIsGroupModalOpen(false); setEditingGroup(null); }}
        onSubmit={handleCreateGroupViaModal}
        isSubmitting={isSubmittingGroup}
        group={editingGroup}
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
        groupName={selectedGroup?.name || 'Chit Group'}
        month={selectedMonth}
        items={
          selectedGroup
            ? buildUnpaidQueueItems({
                group: selectedGroup,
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
        groupName={selectedGroup?.name || 'Chit Group'}
        duration={selectedGroup?.duration || 1}
        members={members}
        onSelectMonth={(m) => setSelectedMonth(m)}
      />

      {/* --- ADD GROUP MEMBER MODAL --- */}
      <AnimatePresence>
        {isMemberModalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMemberModalOpen(false)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-[#ECEEF2]"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-extrabold text-[#181A20]">Add Group Member</h3>
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(false)}
                  className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleAddMember} className="space-y-4">
                <div className="flex items-end gap-2.5">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-[#181A20] mb-1.5">Member Name *</label>
                    <input
                      type="text"
                      value={memberFormData.name}
                      onChange={(e) => setMemberFormData({ ...memberFormData, name: e.target.value })}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full h-12 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 text-sm font-semibold text-[#181A20]"
                      required
                    />
                  </div>

                  <div className="flex flex-col items-center">
                    <label className="block text-xs font-bold text-[#181A20] mb-1.5">Chits</label>
                    <div className="flex items-center gap-1 h-12 bg-[#F4F5F7] border border-[#ECEEF2] rounded-2xl p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setMemberFormData((prev) => ({ ...prev, chitCount: Math.max(1, prev.chitCount - 1) }))}
                        className="w-8 h-full flex items-center justify-center bg-white rounded-xl text-[#181A20] disabled:opacity-40 cursor-pointer"
                        disabled={memberFormData.chitCount <= 1}
                      >
                        <Minus size={14} strokeWidth={2.5} />
                      </button>
                      <div className="w-7 text-center select-none">
                        <span className="text-sm font-extrabold text-[#181A20] tabular-nums">{memberFormData.chitCount}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMemberFormData((prev) => ({ ...prev, chitCount: prev.chitCount + 1 }))}
                        className="w-8 h-full flex items-center justify-center bg-white rounded-xl text-[#181A20] cursor-pointer"
                      >
                        <Plus size={14} strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#181A20] mb-1.5">Mobile Number *</label>
                  <input
                    type="tel"
                    value={memberFormData.phone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setMemberFormData({ ...memberFormData, phone: val });
                    }}
                    placeholder="9876543210"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    className="w-full h-12 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 text-sm font-semibold text-[#181A20]"
                    required
                  />
                </div>

                <div className="pt-2 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsMemberModalOpen(false)}
                    className="flex-1 h-12 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingMember}
                    className="flex-[2] h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold flex items-center justify-center gap-2 text-xs shadow-md shadow-[#FF5200]/20 cursor-pointer"
                  >
                    {isSubmittingMember ? <Loader2 size={16} className="animate-spin" /> : 'Add Member'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- CONFIRM GROUP DELETE MODAL --- */}
      <AnimatePresence>
        {groupToDelete && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setGroupToDelete(null)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 mb-3">
                <AlertTriangle size={22} />
              </div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Delete Chit Group?</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1.5 leading-relaxed">
                Are you sure you want to delete <span className="font-bold text-[#181A20]">{groupToDelete.name}</span>? All member memberships and payments in this group will be permanently removed.
              </p>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setGroupToDelete(null)}
                  disabled={isDeletingGroup}
                  className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteGroup}
                  disabled={isDeletingGroup}
                  className="flex-1 h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold flex items-center justify-center gap-1.5 text-xs shadow-md shadow-rose-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingGroup ? <Loader2 size={16} className="animate-spin" /> : 'Delete Group'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- CONFIRM MEMBER REMOVE MODAL --- */}
      <AnimatePresence>
        {memberToDelete && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMemberToDelete(null)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 mb-3">
                <AlertTriangle size={22} />
              </div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Remove Member</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1.5 leading-relaxed">
                Remove <span className="font-bold text-[#181A20]">{memberToDelete.name}</span> from this group? This wipes their payment history in this group.
              </p>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setMemberToDelete(null)}
                  className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveMember(false)}
                  disabled={isDeletingMember}
                  className="flex-[2] h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold flex items-center justify-center gap-1.5 text-xs shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-50"
                >
                  {isDeletingMember ? <Loader2 size={16} className="animate-spin" /> : <><UserX size={15} /> Remove Chit</>}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- CONFIRM REMOVE ALL MEMBERS MODAL --- */}
      <AnimatePresence>
        {isRemoveAllModalOpen && selectedGroup && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsRemoveAllModalOpen(false)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 mb-3">
                <Trash2 size={22} />
              </div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Remove All Members</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1.5 leading-relaxed">
                Remove <span className="font-bold text-[#181A20]">ALL members</span> from <span className="font-bold text-[#181A20]">{selectedGroup.name}</span>? All memberships and payment records will be cleared.
              </p>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsRemoveAllModalOpen(false)}
                  className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRemoveAllMembers}
                  disabled={isRemovingAllMembers}
                  className="flex-1 h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold flex items-center justify-center gap-1.5 text-xs shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-50"
                >
                  {isRemovingAllMembers ? <Loader2 size={16} className="animate-spin" /> : 'Remove All'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- MEMBER WELCOME WHATSAPP MODAL --- */}
      <AnimatePresence>
        {memberWelcomeModal?.isOpen && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMemberWelcomeModal(null)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200 max-h-[90dvh] flex flex-col"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden shrink-0" />
              <div className="flex items-start justify-between mb-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-200">
                  <CheckCircle2 size={22} />
                </div>
                <button
                  type="button"
                  onClick={() => setMemberWelcomeModal(null)}
                  className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Member Registered!</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1">
                Send a welcome WhatsApp message to <span className="font-bold text-[#181A20]">{memberWelcomeModal.member.name}</span>?
              </p>

              <div className="mt-3.5 p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] flex-1 min-h-0">
                <textarea
                  className="w-full text-xs sm:text-sm text-[#181A20] bg-transparent outline-none resize-y min-h-[200px] max-h-[320px] leading-relaxed"
                  value={memberWelcomeModal.text}
                  onChange={(e) => setMemberWelcomeModal({ ...memberWelcomeModal, text: e.target.value })}
                />
              </div>

              <div className="mt-4 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setMemberWelcomeModal(null)}
                  className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openWhatsApp(memberWelcomeModal.member.phone, memberWelcomeModal.text);
                    setMemberWelcomeModal(null);
                  }}
                  className="flex-[2] h-11 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-white font-extrabold flex items-center justify-center gap-2 text-xs shadow-md shadow-emerald-500/20 cursor-pointer"
                >
                  <MessageCircle size={16} /> Send WhatsApp
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- WINNER WHATSAPP NOTIFICATION MODAL --- */}
      <AnimatePresence>
        {winnerMessageModal?.isOpen && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setWinnerMessageModal(null)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="flex items-start justify-between mb-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 border border-amber-200">
                  <Trophy size={22} />
                </div>
                <button
                  type="button"
                  onClick={() => setWinnerMessageModal(null)}
                  className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Winner Updated!</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1">
                Send congratulatory WhatsApp alert to <span className="font-bold text-[#181A20]">{winnerMessageModal.winner.name}</span>?
              </p>

              <div className="mt-3.5 p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]">
                <textarea
                  className="w-full text-xs sm:text-sm text-[#181A20] bg-transparent outline-none resize-none min-h-[110px] leading-relaxed"
                  value={winnerMessageModal.text}
                  onChange={(e) => setWinnerMessageModal({ ...winnerMessageModal, text: e.target.value })}
                />
              </div>

              <div className="mt-4 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setWinnerMessageModal(null)}
                  className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = `https://wa.me/91${winnerMessageModal.winner.phone}?text=${encodeURIComponent(winnerMessageModal.text)}`;
                    window.open(url, '_blank');
                    setWinnerMessageModal(null);
                  }}
                  className="flex-[2] h-11 rounded-2xl bg-[#25D366] hover:bg-[#1FB858] text-white font-extrabold flex items-center justify-center gap-2 text-xs shadow-md shadow-emerald-500/20 cursor-pointer"
                >
                  <MessageCircle size={16} /> Send Message
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- CONFIRM REMOVE SELECTED MEMBERS MODAL --- */}
      <AnimatePresence>
        {isRemoveSelectedModalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsRemoveSelectedModalOpen(false)}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="w-12 h-12 rounded-2xl bg-[#FFF3EC] flex items-center justify-center text-[#FF5200] mb-3">
                <UserX size={22} />
              </div>
              <h3 className="text-lg font-extrabold text-[#181A20]">Remove Selected Members</h3>
              <p className="text-xs sm:text-sm text-[#686B78] mt-1.5 leading-relaxed">
                Remove <span className="font-bold text-[#181A20]">{selectedMembershipIds.length} selected member(s)</span> from <span className="font-bold text-[#181A20]">{selectedGroup?.name}</span>? Their payment history will be wiped.
              </p>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsRemoveSelectedModalOpen(false)}
                  className="flex-1 h-11 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRemoveSelected}
                  disabled={isRemovingSelected}
                  className="flex-1 h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold flex items-center justify-center gap-1.5 text-xs shadow-md shadow-[#FF5200]/20 cursor-pointer disabled:opacity-50"
                >
                  {isRemovingSelected ? <Loader2 size={16} className="animate-spin" /> : `Remove ${selectedMembershipIds.length}`}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editMemberModal.isOpen && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditMemberModal({ isOpen: false, membershipId: '', userId: '', name: '', phone: '', chitCount: 1, initialChitCount: 1 })}
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="relative w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl border border-slate-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3 sm:hidden" />
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-[#181A20]">Edit Member Details</h3>
                  <p className="text-xs text-[#686B78] mt-0.5">Update display name or mobile number</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditMemberModal({ isOpen: false, membershipId: '', userId: '', name: '', phone: '', chitCount: 1, initialChitCount: 1 })}
                  className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleUpdateMemberDetails} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-[#181A20] mb-1.5 block">Member Name *</label>
                  <input
                    required
                    type="text"
                    value={editMemberModal.name}
                    onChange={(e) => setEditMemberModal((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter name"
                    className="w-full h-12 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 text-sm font-semibold text-[#181A20]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#181A20] mb-1.5 block">Mobile Number</label>
                  <input
                    type="text"
                    value={editMemberModal.phone}
                    onChange={(e) => setEditMemberModal((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="Enter mobile number"
                    className="w-full h-12 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus:bg-white focus:border-[#FF5200] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 text-sm font-semibold text-[#181A20]"
                  />
                </div>

                <div className="pt-2 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditMemberModal({ isOpen: false, membershipId: '', userId: '', name: '', phone: '', chitCount: 1, initialChitCount: 1 })}
                    className="flex-1 h-12 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdatingMemberDetails}
                    className="flex-[2] h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold flex items-center justify-center gap-2 text-xs shadow-md shadow-[#FF5200]/20 disabled:opacity-75 cursor-pointer"
                  >
                    {isUpdatingMemberDetails ? <Loader2 className="animate-spin" size={16} /> : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </AdminLayout>
  );
}
