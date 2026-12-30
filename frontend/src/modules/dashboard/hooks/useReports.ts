import { useResource } from "@/shared/hooks/useResource";
import type { RevenueReport, SalesReport } from "../types/report";

/** Days are cut at the midnight of this device. */
const localTimeZone = () => ({
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

export const useSalesReport = (enabled: boolean) =>
  useResource<SalesReport>("reports/sales", {
    params: localTimeZone(),
  }).useSingleton(enabled);

export const useRevenueReport = (enabled: boolean) =>
  useResource<RevenueReport>("reports/revenue", {
    params: localTimeZone(),
  }).useSingleton(enabled);
