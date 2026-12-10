/**
 * Builds an NPCI-compliant UPI payment deep link (compatible with GPay, PhonePe, Paytm, BHIM).
 * Matches ZionaPOS src/lib/upi.ts specification.
 */
export function buildUpiPaymentLink(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  transactionNote: string;
  transactionRef?: string;
}): string {
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.payeeName.trim().slice(0, 50),
    am: params.amount.toFixed(2),
    cu: "INR",
    tn: params.transactionNote.trim().slice(0, 80),
  });

  if (params.transactionRef) {
    query.set("tr", params.transactionRef.trim().slice(0, 35));
  }

  return `upi://pay?${query.toString()}`;
}
