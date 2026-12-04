import type { EntityDefault } from "@/shared/types/api";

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

export interface Order extends EntityDefault {
  status: OrderStatus;
  subtotal: number;
  taxTotal: number;
  total: number;
  lines?: OrderLine[];
}
