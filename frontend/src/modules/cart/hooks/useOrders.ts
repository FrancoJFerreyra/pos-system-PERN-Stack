import { useResource } from "@/shared/hooks/useResource";
import type { Order } from "../types/order";

const ORDERS_RESOURCE = "orders" as const;

export const useOrders = (options?: Parameters<typeof useResource<Order>>[1]) =>
  useResource<Order>(ORDERS_RESOURCE, options);
