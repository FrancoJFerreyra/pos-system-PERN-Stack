import type { PaymentRequest } from "../types/order";

export type PaymentSplitError = "cardTooHigh" | "tenderedTooLow";

export type PaymentSplit = {
  cash: number;
  change: number;
  error: PaymentSplitError | null;
  payments: PaymentRequest[];
};

/** Splits a total in cents: whatever the card does not cover is paid in cash. */
export const splitPayment = (
  total: number,
  card: number,
  tendered: number,
): PaymentSplit => {
  const cash = Math.max(total - card, 0);
  const change = cash > 0 ? Math.max(tendered - cash, 0) : 0;

  let error: PaymentSplitError | null = null;
  if (card > total) error = "cardTooHigh";
  else if (cash > 0 && tendered < cash) error = "tenderedTooLow";

  const payments: PaymentRequest[] = [];
  if (card > 0) payments.push({ method: "CARD", amount: card });
  if (cash > 0) payments.push({ method: "CASH", amount: cash, tendered });

  return { cash, change, error, payments };
};
