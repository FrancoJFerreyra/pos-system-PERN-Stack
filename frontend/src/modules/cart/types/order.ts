import type { Actor, EntityDefault } from "@/shared/types/api";

export type OrderStatus = "PENDING" | "PAID" | "CANCELLED";

export type PaymentRequest =
  | { method: "CARD"; amount: number }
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

export interface Order extends EntityDefault {
  status: OrderStatus;
  subtotal: number;
  taxTotal: number;
  total: number;
  lines?: OrderLine[];
  /** Left out while the register it was sold in is open, except for admins. */
  payments?: Payment[];
  /** `null` on sales from before sellers were recorded. */
  user?: Actor | null;
}
