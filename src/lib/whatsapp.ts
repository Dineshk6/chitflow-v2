import { arrearsIntoMonth, baseInstallment } from '@/lib/arrears';

type MemberWelcomeParams = {
  memberName: string;
  memberPhone?: string;
  groupName: string;
  chitCount?: number;
  monthlyContribution?: number;
  liftedContribution?: number | null;
  duration?: number;
  totalAmount?: number;
  membersLimit?: number;
  startDate?: string | Date | null;
  groupStatus?: string;
  currentMonth?: number;
  agentName?: string | null;
  agentPhone?: string | null;
  loginUrl?: string;
  isNewAccount?: boolean;
};

const money = (n?: number | null) =>
  typeof n === 'number' && !Number.isNaN(n)
    ? `₹${n.toLocaleString('en-IN')}`
    : null;

const formatDate = (value?: string | Date | null) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export function buildMemberWelcomeWhatsAppMessage({
  memberName,
  memberPhone,
  groupName,
  chitCount = 1,
  monthlyContribution,
  liftedContribution,
  duration,
  totalAmount,
  startDate,
  currentMonth,
  agentName,
  agentPhone,
  loginUrl,
  isNewAccount,
}: MemberWelcomeParams): string {
  const monthly = money(monthlyContribution);
  const lifted = money(liftedContribution);
  const value = money(totalAmount);
  const start = formatDate(startDate);

  const lines = [
    `Hi *${memberName}*, welcome to *${groupName}*.`,
    `Thank you for trusting us with your chit. We are happy to have you.`,
    ``,
    `Chits: *${chitCount}*`,
  ];

  if (value) lines.push(`Chit value: *${value}*`);
  if (monthly) lines.push(`Monthly: *${monthly}*`);
  if (lifted && lifted !== monthly) lines.push(`After lift: *${lifted}*`);
  if (duration) lines.push(`Duration: *${duration} months*`);
  if (start) lines.push(`Starts: *${start}*`);
  if (currentMonth) lines.push(`Current month: *${currentMonth}${duration ? ` of ${duration}` : ''}*`);

  if (loginUrl) {
    lines.push(``, `Login: ${loginUrl}`);
    if (memberPhone) lines.push(`Mobile: *${memberPhone}*`);
    if (isNewAccount) lines.push(`Password: *MemberPassword123!*`);
  }

  lines.push(
    ``,
    `We will keep you updated on payments and auctions.`,
    `Message us anytime if you need help.`
  );

  if (agentName || agentPhone) {
    const agent = [agentName, agentPhone].filter(Boolean).join(' · ');
    lines.push(``, agent);
  }

  return lines.join('\n');
}

type PaymentStatusParams = {
  memberName: string;
  groupName: string;
  month: number;
  totalMonths?: number;
  baseDue: number;
  carriedIn: number;
  totalDue: number;
  paidAmount?: number | null;
  isPaid: boolean;
  nextMonthBaseDue?: number;
  payments?: Array<{ month: number; amount: number; paidAmount?: number | null; status?: string }>;
  dashboardUrl?: string;
};

export function buildPaymentStatusWhatsAppMessage({
  memberName,
  groupName,
  month,
  totalMonths,
  baseDue,
  carriedIn,
  totalDue,
  paidAmount,
  isPaid,
  nextMonthBaseDue,
  payments = [],
  dashboardUrl,
}: PaymentStatusParams): string {
  const effectivePaid = isPaid
    ? (paidAmount != null && paidAmount > 0 ? paidAmount : totalDue)
    : (paidAmount != null && paidAmount > 0 ? paidAmount : 0);
  const remaining = isPaid ? 0 : Math.max(0, totalDue - effectivePaid);

  const prevShortfall = [...payments]
    .filter(
      (p) =>
        p.month < month &&
        p.paidAmount !== null &&
        p.paidAmount !== undefined &&
        Number(p.amount) - Number(p.paidAmount) > 0
    )
    .sort((a, b) => b.month - a.month)[0];

  const lines = [
    `*${groupName} · Payment Update*`,
    ``,
    `*Member:* ${memberName}`,
    `*Month:* ${month}${totalMonths ? ` of ${totalMonths}` : ''}`,
  ];

  if (carriedIn > 0) {
    lines.push(`*Month ${month} Chit:* ₹${baseDue.toLocaleString('en-IN')}`);
    lines.push(`*Previous Pending Added:* +₹${carriedIn.toLocaleString('en-IN')}`);
    if (prevShortfall) {
      const prevPaid = Number(prevShortfall.paidAmount) || 0;
      const prevAmt = Number(prevShortfall.amount) || 0;
      const prevLeft = Math.max(0, prevAmt - prevPaid);
      lines.push(
        `(In Month ${prevShortfall.month}, paid only ₹${prevPaid.toLocaleString('en-IN')} out of ₹${prevAmt.toLocaleString('en-IN')}; remaining ₹${prevLeft.toLocaleString('en-IN')} added to Month ${month})`
      );
    }
  }

  lines.push(`*Updated Total Due:* ₹${totalDue.toLocaleString('en-IN')}`);

  if (effectivePaid > 0) {
    lines.push(`*Paid (Month ${month}):* ₹${effectivePaid.toLocaleString('en-IN')}`);
  }

  lines.push(
    `*Status:* ${isPaid ? 'PAID ✅' : effectivePaid > 0 ? 'PARTIAL PAYMENT ⚠️' : 'PENDING ⏳'}`
  );

  if (!isPaid && effectivePaid > 0 && remaining > 0) {
    const nextMonthInfo =
      totalMonths && month < totalMonths && nextMonthBaseDue
        ? ` (Month ${month + 1} due will be ₹${(nextMonthBaseDue + remaining).toLocaleString('en-IN')})`
        : '';
    lines.push(
      ``,
      `You paid ₹${effectivePaid.toLocaleString('en-IN')} out of ₹${totalDue.toLocaleString('en-IN')}. Remaining ₹${remaining.toLocaleString('en-IN')} is added to next month${nextMonthInfo}.`
    );
  } else if (!isPaid && remaining > 0) {
    lines.push(`*Balance Payable:* ₹${remaining.toLocaleString('en-IN')}`);
  }

  if (dashboardUrl) {
    lines.push(``, `Passbook: ${dashboardUrl}`);
  }

  return lines.join('\n');
}

type PaymentReceiptWhatsAppParams = {
  receiptNo: string;
  memberName: string;
  groupName: string;
  month: number;
  totalMonths?: number;
  amountPaid: number;
  totalDue: number;
  isPaid: boolean;
  paymentMode?: string | null;
  utrNumber?: string | null;
  paidAt?: string | Date | null;
  agentName?: string | null;
  dashboardUrl?: string;
};

export function buildPaymentReceiptWhatsAppMessage({
  receiptNo,
  memberName,
  groupName,
  month,
  totalMonths,
  amountPaid,
  totalDue,
  isPaid,
  paymentMode,
  utrNumber,
  paidAt,
  agentName,
  dashboardUrl,
}: PaymentReceiptWhatsAppParams): string {
  const paidDate = formatDate(paidAt) || formatDate(new Date());
  const remaining = isPaid ? 0 : Math.max(0, totalDue - amountPaid);

  const lines = [
    `*${groupName} · Payment Receipt*`,
    ``,
    `*Receipt No:* ${receiptNo}`,
    `*Member:* ${memberName}`,
    `*Month:* ${month}${totalMonths ? ` of ${totalMonths}` : ''}`,
    `*Amount Paid:* ₹${amountPaid.toLocaleString('en-IN')}`,
    `*Status:* ${isPaid ? 'PAID ✅' : 'PARTIAL ⚠️'}`,
  ];

  if (remaining > 0) {
    lines.push(`*Remaining Balance:* ₹${remaining.toLocaleString('en-IN')}`);
  }
  if (paymentMode) {
    lines.push(`*Mode:* ${paymentMode}`);
  }
  if (utrNumber) {
    lines.push(`*Ref / UTR:* ${utrNumber}`);
  }
  if (paidDate) {
    lines.push(`*Date:* ${paidDate}`);
  }
  if (agentName) {
    lines.push(`*Received by:* ${agentName}`);
  }
  if (dashboardUrl) {
    lines.push(``, `Passbook: ${dashboardUrl}`);
  }

  return lines.join('\n');
}

export function openWhatsApp(phone: string, text: string) {
  const digits = String(phone || '').replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  if (!withCountry) return;
  window.open(
    `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`,
    '_blank'
  );
}

export interface UnpaidQueuePayload {
  key: string;
  name: string;
  phone: string;
  dueLabel: string;
  message: string;
}

interface UnpaidQueueGroupLike {
  name?: string;
  duration?: number;
  monthlyContribution?: number;
  liftedContribution?: number | null;
  calculationType?: string;
}

interface UnpaidQueueMemberLike {
  id: string;
  membershipId?: string;
  name?: string;
  phone?: string | null;
  mobile?: string | null;
  liftedMonths?: number[];
  arrearsByMonth?: Record<number, number>;
  totalArrears?: number;
  payments?: Array<{ month: number; amount: number; paidAmount?: number | null; status?: string }>;
}

export function buildUnpaidQueueItems({
  group,
  month,
  members,
  customAmounts,
  paidAmounts,
  origin,
}: {
  group: UnpaidQueueGroupLike;
  month: number;
  members: UnpaidQueueMemberLike[];
  customAmounts: Record<string, string>;
  paidAmounts: Record<string, string>;
  origin: string;
}): UnpaidQueuePayload[] {
  if (!group || !Array.isArray(members)) return [];
  const items: UnpaidQueuePayload[] = [];

  members.forEach((m) => {
    const payment = m.payments?.find((p) => p.month === month);
    if (payment?.status === 'PAID') return;

    const phone = m.phone || m.mobile || '';
    const key = m.membershipId || m.id;
    const carriedIn = arrearsIntoMonth(m.payments, month, m.arrearsByMonth, m.totalArrears);
    const liftedBefore = m.liftedMonths?.some((wonMonth: number) => wonMonth < month);
    const baseDue = baseInstallment(group, !!liftedBefore);
    const totalDue = parseFloat(customAmounts[key]) || payment?.amount || baseDue + carriedIn;
    const typedPaid = paidAmounts[key];
    const paidAmount =
      typedPaid !== undefined && typedPaid !== ''
        ? parseFloat(typedPaid)
        : (payment?.paidAmount ?? null);
    const effectivePaid = paidAmount != null && paidAmount > 0 ? paidAmount : 0;
    const remaining = Math.max(0, totalDue - effectivePaid);
    const liftedByNext = m.liftedMonths?.some((wonMonth: number) => wonMonth <= month);
    const nextMonthBaseDue = baseInstallment(group, !!liftedByNext);

    items.push({
      key,
      name: m.name || 'Member',
      phone,
      dueLabel:
        effectivePaid > 0
          ? `₹${remaining.toLocaleString('en-IN')} balance (paid ₹${effectivePaid.toLocaleString('en-IN')})`
          : `₹${totalDue.toLocaleString('en-IN')} pending`,
      message: buildPaymentStatusWhatsAppMessage({
        memberName: m.name || 'Member',
        groupName: group.name || 'Chit Group',
        month,
        totalMonths: group.duration,
        baseDue,
        carriedIn,
        totalDue,
        paidAmount,
        isPaid: false,
        nextMonthBaseDue,
        payments: m.payments || [],
        dashboardUrl: `${origin}/auth/member/login`,
      }),
    });
  });

  return items;
}
