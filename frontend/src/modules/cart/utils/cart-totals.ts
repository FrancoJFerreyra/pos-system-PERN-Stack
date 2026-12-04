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
import type { CartItem } from "../types/cart";

const MINOR_UNIT_SCALE = 2;

export type CartTotals = {
  subtotal: number;
  taxTotal: number;
  total: number;
};

const fromCents = (amount: number): Dinero<number> =>
  dinero({ amount, currency: EUR, scale: MINOR_UNIT_SCALE });

const toCents = (money: Dinero<number>): number =>
  toSnapshot(transformScale(money, MINOR_UNIT_SCALE, halfUp)).amount;

/** Mirrors `backend/src/modules/orders/order.pricing.ts`: net price, tax rounded half-up per line. */
export const calculateLineTotals = ({ product, quantity }: CartItem) => {
  const subtotal = multiply(fromCents(product.price), quantity);
  const tax = multiply(subtotal, { amount: product.taxRate, scale: 2 });

  return { lineSubtotal: toCents(subtotal), lineTax: toCents(tax) };
};

export const calculateCartTotals = (items: CartItem[]): CartTotals => {
  const lines = items.map(calculateLineTotals);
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
