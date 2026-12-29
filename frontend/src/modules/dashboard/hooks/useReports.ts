import { useResource } from "@/shared/hooks/useResource";
import type { RevenueReport, SalesReport } from "../types/report";

/** Days are cut at the midnight of this device. */
const localTimeZone = () => ({
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

export const useSalesReport = () =>
  useResource<SalesReport>("reports/sales", {
    params: localTimeZone(),
  }).useSingleton();

export const useRevenueReport = () =>
  useResource<RevenueReport>("reports/revenue", {
    params: localTimeZone(),
  }).useSingleton();
