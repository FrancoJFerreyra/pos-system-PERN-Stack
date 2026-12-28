import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import { listQueuedSales } from "../offline/sale-queue";
import { syncQueuedSales, type SendSale } from "../offline/sale-sync";

export const SALE_QUEUE_KEY = ["sale-queue"] as const;

/** What the server stores of a sale: the rest of the queue entry is ours. */
const sendQueuedSale: SendSale = ({
  clientId,
  cashSessionId,
  chargedAt,
  lines,
  payments,
}) =>
  apiClient.post("/api/orders", {
    clientId,
    cashSessionId,
    chargedAt,
    lines,
    payments,
  });

/**
 * Keeps the queue of sales charged offline in view and sends the signed-in
 * cashier's sales when they sign in, when the connection returns, or on demand.
 *
 * Both calls use `networkMode: "always"`: React Query pauses by default while
 * the browser is offline, but the queue lives on this device and needs no network.
 */
export const useSaleSync = () => {
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();

  const { data: queued = [] } = useQuery({
    queryKey: SALE_QUEUE_KEY,
    queryFn: listQueuedSales,
    networkMode: "always",
  });

  const { mutate, isPending: isSyncing } = useMutation({
    mutationFn: (cashierId: number) =>
      syncQueuedSales(cashierId, sendQueuedSale),
    networkMode: "always",
    onSuccess: ({ sent }) => {
      // Sales that now exist change what these screens show.
      if (sent > 0) {
        void queryClient.invalidateQueries({ queryKey: ["orders"] });
        void queryClient.invalidateQueries({ queryKey: ["cash-sessions"] });
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: SALE_QUEUE_KEY }),
  });

  const sync = useCallback(() => {
    if (userId !== undefined) mutate(userId);
  }, [mutate, userId]);

  useEffect(() => {
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [sync]);

  const mine = queued.filter((sale) => sale.userId === userId);
  return {
    pending: mine.filter((sale) => !sale.rejection).length,
    rejected: mine.filter((sale) => sale.rejection).length,
    fromOthers: queued.length - mine.length,
    isSyncing,
    sync,
  };
};
