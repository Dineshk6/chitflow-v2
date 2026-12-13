export type ArrearsPayment = {
  month: number;
  amount: number;
  paidAmount?: number | null;
};

/** Balance carried into each recorded month, and the balance still owed after the latest payment. */
export function computeCarry(payments: ArrearsPayment[]) {
  const arrearsByMonth: Record<number, number> = {};
  let carried = 0;
  const sorted = [...payments].sort((a, b) => a.month - b.month);

  for (const payment of sorted) {
    arrearsByMonth[payment.month] = carried;
    if (payment.paidAmount !== null && payment.paidAmount !== undefined) {
      // `amount` is the full due for that month, including anything already carried in.
      carried = Math.max(0, Number(payment.amount) - Number(payment.paidAmount));
    }
  }

  return { arrearsByMonth, totalArrears: carried };
}

export function arrearsIntoMonth(
  payments: ArrearsPayment[] | undefined,
  forMonth: number,
  arrearsByMonth?: Record<number, number> | null,
  totalArrears?: number
): number {
  const list = payments || [];
  if (list.length > 0) {
    let carried = 0;
    for (const payment of [...list].sort((a, b) => a.month - b.month)) {
      if (payment.month >= forMonth) break;
      if (payment.paidAmount !== null && payment.paidAmount !== undefined) {
        carried = Math.max(0, Number(payment.amount) - Number(payment.paidAmount));
      }
    }
    const lastMonth = list.reduce((max, payment) => Math.max(max, payment.month), 0);
    // Older rows may only have totalArrears, with no paidAmount stored yet.
    if (forMonth > lastMonth && carried === 0 && Number(totalArrears) > 0) {
      return Number(totalArrears) || 0;
    }
    return carried;
  }

  if (arrearsByMonth && arrearsByMonth[forMonth] !== undefined) {
    return Number(arrearsByMonth[forMonth]) || 0;
  }
  return Number(totalArrears) || 0;
}

export function baseInstallment(
  group: { monthlyContribution?: number | null; liftedContribution?: number | null } | null | undefined,
  liftedBefore: boolean
): number {
  if (liftedBefore && group?.liftedContribution) return group.liftedContribution;
  return group?.monthlyContribution || 0;
}
