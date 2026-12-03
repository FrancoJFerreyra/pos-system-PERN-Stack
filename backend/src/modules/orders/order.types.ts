import { ApiRelationQuery } from "@/common/http/api-types.js";
import { OrderStatus } from "@/generated/prisma/enums.js";
import { LinePricing, OrderTotals } from "./order.pricing.js";

export type CreateOrderData = {
  lines: { productId: number; quantity: number }[];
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
};

export type GetAllOrderQuery = {
  status?: OrderStatus;
} & ApiRelationQuery;

export type GetByIdOrderQuery = ApiRelationQuery;
