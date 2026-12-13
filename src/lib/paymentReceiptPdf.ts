import { jsPDF } from 'jspdf';

export type PaymentReceiptPdfParams = {
  receiptNo: string;
  memberName: string;
  memberPhone?: string | null;
  groupName: string;
  month: number;
  totalMonths?: number;
  amountDue: number;
  amountPaid: number;
  isPaid: boolean;
  paymentMode?: string | null;
  utrNumber?: string | null;
  paidAt?: string | Date | null;
  agentName?: string | null;
  agentPhone?: string | null;
  agentUpiId?: string | null;
};

function formatReceiptDate(value?: string | Date | null): string {
  const d = value ? (value instanceof Date ? value : new Date(value)) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadPaymentReceiptPdf({
  receiptNo,
  memberName,
  memberPhone,
  groupName,
  month,
  totalMonths,
  amountDue,
  amountPaid,
  isPaid,
  paymentMode,
  utrNumber,
  paidAt,
  agentName,
  agentPhone,
  agentUpiId,
}: PaymentReceiptPdfParams) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  const orange: [number, number, number] = [255, 82, 0];
  const ink: [number, number, number] = [24, 26, 32];
  const muted: [number, number, number] = [104, 107, 120];
  const surface: [number, number, number] = [248, 249, 251];
  const emerald: [number, number, number] = [16, 185, 129];
  const remaining = isPaid ? 0 : Math.max(0, amountDue - amountPaid);

  // Top accent bar
  doc.setFillColor(...orange);
  doc.rect(0, 0, 148, 4, 'F');

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...ink);
  doc.text('CHITFLOW RECEIPT', 14, 17);

  doc.setFontSize(9);
  doc.setTextColor(...orange);
  doc.text(`#${receiptNo}`, 134, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text(groupName, 14, 23);
  doc.text(`Date: ${formatReceiptDate(paidAt)}`, 134, 23, { align: 'right' });

  // Amount banner
  doc.setFillColor(...surface);
  doc.roundedRect(14, 30, 120, 28, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text('AMOUNT RECEIVED', 20, 38);

  doc.setFontSize(18);
  doc.setTextColor(...ink);
  doc.text(`Rs.${amountPaid.toLocaleString('en-IN')}`, 20, 49);

  // Status pill
  if (isPaid) {
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(98, 38, 30, 9, 4.5, 4.5, 'F');
    doc.setFontSize(8.5);
    doc.setTextColor(...emerald);
    doc.text('PAID', 113, 44, { align: 'center' });
  } else {
    doc.setFillColor(255, 243, 236);
    doc.roundedRect(96, 38, 32, 9, 4.5, 4.5, 'F');
    doc.setFontSize(8.5);
    doc.setTextColor(...orange);
    doc.text('PARTIAL', 112, 44, { align: 'center' });
  }

  // Details card
  const rows: Array<[string, string]> = [
    ['Member', memberName],
    ['Mobile', memberPhone || '-'],
    ['Chit Group', groupName],
    ['Installment', `Month ${month}${totalMonths ? ` of ${totalMonths}` : ''}`],
    ['Total Due', `Rs.${amountDue.toLocaleString('en-IN')}`],
    ['Paid Amount', `Rs.${amountPaid.toLocaleString('en-IN')}`],
  ];

  if (remaining > 0) {
    rows.push(['Balance Carried', `Rs.${remaining.toLocaleString('en-IN')}`]);
  }
  rows.push(['Payment Mode', paymentMode || 'CASH']);
  if (utrNumber) {
    rows.push(['UTR / Reference', utrNumber]);
  }
  rows.push(['Received By', agentName || 'Agent']);
  if (agentPhone) {
    rows.push(['Agent Mobile', agentPhone]);
  }
  if (agentUpiId) {
    rows.push(['Agent UPI', agentUpiId]);
  }

  let y = 68;
  for (let i = 0; i < rows.length; i += 1) {
    const [label, value] = rows[i];
    if (i % 2 === 0) {
      doc.setFillColor(250, 251, 252);
      doc.rect(14, y - 4.5, 120, 8.5, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...muted);
    doc.text(label, 18, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...ink);
    doc.text(String(value).slice(0, 36), 130, y, { align: 'right' });
    y += 9;
  }

  // Footer
  doc.setDrawColor(236, 238, 242);
  doc.line(14, 192, 134, 192);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text('System-generated ChitFlow payment receipt.', 14, 198);
  doc.text('ChitFlow Ledger', 134, 198, { align: 'right' });

  const safeMember = memberName.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'member';
  const safeGroup = groupName.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'chit';
  doc.save(`${safeGroup}-m${month}-${safeMember}-receipt.pdf`);
}

