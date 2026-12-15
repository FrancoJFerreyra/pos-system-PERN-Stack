import { PaymentMethod } from "@/generated/prisma/enums.js";

type RefundPaymentData = { method: PaymentMethod; amount: number };

export type CreateRefundData = {
  lines: { orderLineId: number; quantity: number }[];
  payments: RefundPaymentData[];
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
