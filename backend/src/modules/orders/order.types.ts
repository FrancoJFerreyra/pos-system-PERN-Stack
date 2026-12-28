import { ApiRelationQuery, DateRangeQuery } from "@/common/http/api-types.js";
import { PaginationQuery } from "@/common/http/pagination.js";
import { OrderStatus, PaymentMethod } from "@/generated/prisma/enums.js";
import { LinePricing, OrderTotals } from "./order.pricing.js";

type PaymentData = {
  method: PaymentMethod;
  amount: number;
  tendered?: number;
  /** Stripe PaymentIntent that paid a card payment. */
  paymentIntentId?: string;
};

export type CreateOrderData = {
  clientId: string;
  /** Only for a sale charged offline: where and when it was taken. */
  cashSessionId?: number;
  chargedAt?: Date;
  lines: { productId: number; quantity: number; unitPrice?: number }[];
  payments: PaymentData[];
};

export type NewOrderLineData = LinePricing & {
  productId: number;
  quantity: number;
  productName: string;
  productSku: string;
  unitPrice: number;
  taxRate: number;
};

export type NewOrderData = OrderTotals & {
  userId: number;
  clientId: string;
  requestHash: string;
  /** When a sale charged offline was taken; otherwise the database's now. */
  createdAt?: Date;
  /** Set when the sale reached a session that had already closed. */
  syncedLateAt?: Date;
  lines: NewOrderLineData[];
  payments: (Omit<PaymentData, "paymentIntentId"> & {
    stripePaymentIntentId?: string;
    cashSessionId: number;
  })[];
};

export type GetAllOrderQuery = {
  status?: OrderStatus;
  cashSessionId?: number;
} & DateRangeQuery &
  ApiRelationQuery &
  PaginationQuery;

export type GetByIdOrderQuery = ApiRelationQuery;
