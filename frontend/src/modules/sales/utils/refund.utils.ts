import type { Refundable } from "@/modules/cart/types/order";

type Line = Refundable["lines"][number];

/** Units chosen per order line. */
export type Units = Record<number, number>;

/**
 * Mirrors the API's proration (`refund.pricing.ts`), which rejects payments
 * that do not add up to its own figure.
 */
const lineShare = (line: Line, units: number) => {
  const sold = line.quantity + line.refundedQuantity;
  const shareOfFirst = (amount: number, count: number) =>
    Math.floor((2 * amount * count + sold) / (2 * sold));
  const of = (amount: number) =>
    shareOfFirst(amount, line.refundedQuantity + units) -
    shareOfFirst(amount, line.refundedQuantity);
  return of(line.lineSubtotal) + of(line.lineTax);
};

export const refundTotal = (lines: Line[], units: Units) =>
  lines.reduce(
    (sum, line) => sum + lineShare(line, units[line.orderLineId] ?? 0),
    0,
  );
