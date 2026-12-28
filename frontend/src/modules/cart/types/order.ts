import type { Actor, EntityDefault } from "@/shared/types/api";

export type OrderStatus = "PENDING" | "PAID" | "CANCELLED";

/** How a sale is split before the card is charged: a card has no intent yet. */
export type PaymentPlan =
  | { method: "CARD"; amount: number }
  | { method: "CASH"; amount: number; tendered: number };

/** What the server receives: a card payment names the Stripe intent that paid it. */
export type PaymentRequest =
  | { method: "CARD"; amount: number; paymentIntentId: string }
  | { method: "CASH"; amount: number; tendered: number };

export interface OrderLine {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  lineSubtotal: number;
  lineTax: number;
}

export type Payment = {
  id: number;
  method: PaymentRequest["method"];
  amount: number;
  /** Cash handed over; `null` for cards. */
  tendered: number | null;
};

export type Refund = {
  id: number;
  total: number;
  reason: string;
  createdAt: string;
  user: Actor;
  lines: {
    id: number;
    quantity: number;
    orderLine: { productName: string };
  }[];
  /** Left out while the register it was paid back from is open. */
  payments?: { id: number; method: PaymentRequest["method"]; amount: number }[];
};

/** What can still be refunded of one sale. */
export type Refundable = {
  lines: {
    orderLineId: number;
    productName: string;
    /** Units left to refund. */
    quantity: number;
    refundedQuantity: number;
    lineSubtotal: number;
    lineTax: number;
  }[];
  available: Record<PaymentRequest["method"], number>;
};

export interface Order extends EntityDefault {
  status: OrderStatus;
  subtotal: number;
  taxTotal: number;
  total: number;
  refundedTotal: number;
  /** `total` less `refundedTotal`. */
  netTotal: number;
  /** When it reached the server after its register had closed; else `null`. */
  syncedLateAt: string | null;
  lines?: OrderLine[];
  refunds?: Refund[];
  /** Left out while the register it was sold in is open, except for admins. */
  payments?: Payment[];
  /** `null` on sales from before sellers were recorded. */
  user?: Actor | null;
}
