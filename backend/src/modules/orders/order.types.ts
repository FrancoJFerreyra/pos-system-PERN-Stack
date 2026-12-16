import { ApiRelationQuery, DateRangeQuery } from "@/common/http/api-types.js";
import { PaginationQuery } from "@/common/http/pagination.js";
import { OrderStatus, PaymentMethod } from "@/generated/prisma/enums.js";
import { LinePricing, OrderTotals } from "./order.pricing.js";

type PaymentData = {
  method: PaymentMethod;
  amount: number;
  tendered?: number;
};

export type CreateOrderData = {
  clientId: string;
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
  userId: number;
  clientId: string;
  requestHash: string;
  lines: NewOrderLineData[];
  payments: (PaymentData & { cashSessionId: number })[];
};

export type GetAllOrderQuery = {
  status?: OrderStatus;
  cashSessionId?: number;
} & DateRangeQuery &
  ApiRelationQuery &
  PaginationQuery;

export type GetByIdOrderQuery = ApiRelationQuery;
