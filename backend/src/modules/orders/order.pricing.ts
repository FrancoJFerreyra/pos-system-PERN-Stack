import {
  EUR,
  add,
  dinero,
  halfUp,
  multiply,
  toSnapshot,
  transformScale,
  type Dinero,
} from "dinero.js";

const CURRENCY = EUR;
const MINOR_UNIT_SCALE = 2;

export type LinePricingInput = {
  unitPrice: number;
  quantity: number;
  taxRate: number;
};

export type LinePricing = {
  lineSubtotal: number;
  lineTax: number;
};

export type OrderTotals = {
  subtotal: number;
  taxTotal: number;
  total: number;
};

const fromCents = (amount: number): Dinero<number> =>
  dinero({ amount, currency: CURRENCY, scale: MINOR_UNIT_SCALE });

const toCents = (money: Dinero<number>): number =>
  toSnapshot(transformScale(money, MINOR_UNIT_SCALE, halfUp)).amount;

/**
 * Prices are the net amount; tax is added on top using the whole-percent `taxRate`.
 * Tax is rounded half-up per line so the lines always add up to the order total.
 */
export const calculateLinePricing = ({
  unitPrice,
  quantity,
  taxRate,
}: LinePricingInput): LinePricing => {
  const subtotal = multiply(fromCents(unitPrice), quantity);
  const tax = multiply(subtotal, { amount: taxRate, scale: 2 });

  return { lineSubtotal: toCents(subtotal), lineTax: toCents(tax) };
};

export const calculateOrderTotals = (lines: LinePricing[]): OrderTotals => {
  const zero = fromCents(0);
  const subtotal = lines.reduce(
    (sum, line) => add(sum, fromCents(line.lineSubtotal)),
    zero,
  );
  const taxTotal = lines.reduce(
    (sum, line) => add(sum, fromCents(line.lineTax)),
    zero,
  );

  return {
    subtotal: toCents(subtotal),
    taxTotal: toCents(taxTotal),
    total: toCents(add(subtotal, taxTotal)),
  };
};
