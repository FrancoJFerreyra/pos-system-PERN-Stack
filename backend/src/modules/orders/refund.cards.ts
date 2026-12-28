import type { RefundPaymentData } from "./refund.types.js";

type CardPayment = { amount: number; stripePaymentIntentId: string | null };

export type CardRefundPart = {
  amount: number;
  /** Absent when the sale was paid by card before Stripe: it is only recorded. */
  paymentIntentId?: string;
  alreadyRefunded: number;
};

/**
 * Splits a card refund over the charges that paid the sale, each up to what it
 * has left. Whatever no charge covers was paid without Stripe.
 */
export function splitCardRefund(
  amount: number,
  payments: CardPayment[],
  refunded: Pick<RefundPaymentData, "amount" | "stripePaymentIntentId">[],
): CardRefundPart[] {
  let pending = amount;
  const parts: CardRefundPart[] = [];

  for (const { stripePaymentIntentId, amount: charged } of payments) {
    if (!stripePaymentIntentId) continue;
    const alreadyRefunded = refunded
      .filter((item) => item.stripePaymentIntentId === stripePaymentIntentId)
      .reduce((sum, item) => sum + item.amount, 0);
    const taken = Math.min(pending, charged - alreadyRefunded);
    if (taken <= 0) continue;
    parts.push({
      amount: taken,
      paymentIntentId: stripePaymentIntentId,
      alreadyRefunded,
    });
    pending -= taken;
  }

  return pending > 0
    ? [...parts, { amount: pending, alreadyRefunded: 0 }]
    : parts;
}
