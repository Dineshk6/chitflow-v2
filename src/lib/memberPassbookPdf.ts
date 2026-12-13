import { jsPDF } from 'jspdf';
import { arrearsIntoMonth, baseInstallment } from './arrears';

type PassbookPdfParams = {
  memberName: string;
  memberPhone: string;
  gd: {
    group: {
      id: string;
      name: string;
      totalAmount: number;
      monthlyContribution: number;
      liftedContribution?: number | null;
      duration: number;
    };
    agent?: {
      name?: string | null;
      phone?: string | null;
      upiId?: string | null;
    } | null;
    payments?: Array<{
      month: number;
      amount: number;
      paidAmount?: number | null;
      status: string;
      paymentMode?: string | null;
      utrNumber?: string | null;
    }>;
    myWins?: number[];
    totalPaid?: number;
  };
};

export function downloadMemberPassbookPdf({
  memberName,
  memberPhone,
  gd,
}: PassbookPdfParams) {
  const { group, agent, payments = [], myWins = [] } = gd;
  const duration = group.duration || 10;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const orange: [number, number, number] = [255, 82, 0];
  const ink: [number, number, number] = [24, 26, 32];
  const muted: [number, number, number] = [104, 107, 120];
  const lightBg: [number, number, number] = [244, 245, 247];

  doc.setFillColor(...orange);
  doc.rect(0, 0, 210, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...ink);
  doc.text('CHITFLOW PASSBOOK', 18, 18);

  doc.setFontSize(10);
  doc.setTextColor(...orange);
  doc.text(group.name.toUpperCase(), 192, 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...muted);
  doc.text(`Member: ${memberName}  |  Mobile: ${memberPhone || '-'}`, 18, 25);
  doc.text(
    `Agent: ${agent?.name || 'Agent'}${agent?.phone ? ` (${agent.phone})` : ''}${agent?.upiId ? `  |  UPI: ${agent.upiId}` : ''}`,
    18,
    30.5
  );
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    192,
    30.5,
    { align: 'right' }
  );

  // Summary strip
  const totalCashPaid = payments.reduce((sum, p) => {
    if (p.paidAmount !== null && p.paidAmount !== undefined) return sum + (Number(p.paidAmount) || 0);
    return sum + (p.status === 'PAID' ? Number(p.amount) || 0 : 0);
  }, 0);
  const paidMonths = new Set(payments.filter((p) => p.status === 'PAID').map((p) => p.month)).size;

  doc.setFillColor(...lightBg);
  doc.roundedRect(18, 36, 174, 20, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text('CHIT VALUE', 24, 43);
  doc.text('MONTHLY', 70, 43);
  doc.text('SETTLED', 114, 43);
  doc.text('CASH PAID', 156, 43);

  doc.setFontSize(11.5);
  doc.setTextColor(...ink);
  doc.text(`Rs.${group.totalAmount.toLocaleString('en-IN')}`, 24, 51);
  doc.text(`Rs.${group.monthlyContribution.toLocaleString('en-IN')}`, 70, 51);
  doc.text(`${paidMonths} / ${duration} mo`, 114, 51);
  doc.setTextColor(...orange);
  doc.text(`Rs.${totalCashPaid.toLocaleString('en-IN')}`, 156, 51);

  // Table header
  let y = 66;
  const renderTableHeader = () => {
    doc.setFillColor(...ink);
    doc.roundedRect(18, y, 174, 8.5, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('MO', 22, y + 5.7);
    doc.text('DUE AMT', 44, y + 5.7);
    doc.text('PAID CASH', 82, y + 5.7);
    doc.text('MODE / UTR', 120, y + 5.7);
    doc.text('STATUS', 188, y + 5.7, { align: 'right' });
    y += 11;
  };

  renderTableHeader();

  for (let month = 1; month <= duration; month += 1) {
    if (y > 272) {
      doc.addPage();
      y = 20;
      renderTableHeader();
    }

    const payment = payments.find((p) => p.month === month);
    const isPaid = payment?.status === 'PAID';
    const paidCash =
      payment?.paidAmount !== null && payment?.paidAmount !== undefined
        ? Number(payment.paidAmount) || 0
        : isPaid
          ? Number(payment?.amount) || 0
          : 0;
    const isPartial = !isPaid && paidCash > 0;
    const isWin = myWins.includes(month);
    const liftedBefore = myWins.some((w) => w < month);
    const base = baseInstallment(group, liftedBefore);
    const carried = arrearsIntoMonth(payments, month);
    const dueAmt =
      payment?.paidAmount != null
        ? Number(payment.amount)
        : Math.max(Number(payment?.amount) || 0, base + carried);

    if (month % 2 === 0) {
      doc.setFillColor(249, 250, 252);
      doc.rect(18, y - 4, 174, 8, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...ink);
    doc.text(`M${month}`, 22, y + 1.5);

    doc.setFont('helvetica', 'normal');
    doc.text(`Rs.${dueAmt.toLocaleString('en-IN')}`, 44, y + 1.5);
    doc.text(paidCash > 0 ? `Rs.${paidCash.toLocaleString('en-IN')}` : '-', 82, y + 1.5);

    const modeStr = payment?.utrNumber
      ? `${payment.paymentMode || 'UPI'} (${payment.utrNumber.slice(0, 12)})`
      : payment?.paymentMode || '-';
    doc.setTextColor(...muted);
    doc.text(modeStr, 120, y + 1.5);

    const statusLabel = isWin ? 'WON' : isPaid ? 'PAID' : isPartial ? 'PARTIAL' : 'PENDING';
    if (isPaid) doc.setTextColor(22, 163, 74);
    else if (isPartial || isWin) doc.setTextColor(...orange);
    else doc.setTextColor(...muted);
    doc.setFont('helvetica', 'bold');
    doc.text(statusLabel, 188, y + 1.5, { align: 'right' });

    y += 8.2;
  }

  doc.save(`${group.name.replace(/\s+/g, '-')}-Passbook.pdf`);
}

