import { PaymentMethod } from "@/generated/prisma/enums.js";

export type RefundPaymentData = {
  method: PaymentMethod;
  amount: number;
  stripePaymentIntentId?: string | null;
  stripeRefundId?: string | null;
};

export type CreateRefundData = {
  lines: { orderLineId: number; quantity: number }[];
  payments: Pick<RefundPaymentData, "method" | "amount">[];
  reason: string;
};

export type NewRefundData = {
  orderId: number;
  cashSessionId: number;
  userId: number;
  total: number;
  reason: string;
  lines: {
    orderLineId: number;
    quantity: number;
    subtotal: number;
    tax: number;
  }[];
  payments: RefundPaymentData[];
};
