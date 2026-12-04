import { ApiRelationQuery } from "@/common/http/api-types.js";
import { OrderStatus, PaymentMethod } from "@/generated/prisma/enums.js";
import { LinePricing, OrderTotals } from "./order.pricing.js";

type PaymentData = {
  method: PaymentMethod;
  amount: number;
  tendered?: number;
};

export type CreateOrderData = {
  lines: { productId: number; quantity: number }[];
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
  lines: NewOrderLineData[];
  payments: (PaymentData & { cashSessionId: number })[];
};

export type GetAllOrderQuery = {
  status?: OrderStatus;
} & ApiRelationQuery;

export type GetByIdOrderQuery = ApiRelationQuery;
