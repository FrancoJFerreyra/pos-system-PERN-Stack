import { useQueryClient } from "@tanstack/react-query";
import type { Refundable } from "@/modules/cart/types/order";
import { useResource } from "@/shared/hooks/useResource";
import type { ApiError } from "@/shared/types/api";

export const useRefundable = (orderId: number) =>
  useResource<Refundable>(`orders/${orderId}/refundable`).useSingleton();

type Callbacks = {
  onRefunded: () => void;
  onError: (error: ApiError) => void;
};

/** `POST /orders/:id/refunds`, after which every view of sales is stale. */
export const useCreateRefund = (
  orderId: number,
  { onRefunded, onError }: Callbacks,
) => {
  const queryClient = useQueryClient();
  const forgetRefundable = () =>
    queryClient.removeQueries({ queryKey: [`orders/${orderId}/refundable`] });
  const { useCreate } = useResource(`orders/${orderId}/refunds`, {
    onCreateSuccess: () => {
      forgetRefundable();
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      onRefunded();
    },
    onError: (error) => {
      // What is left to refund may have changed under us.
      forgetRefundable();
      onError(error);
    },
  });
  return useCreate();
};
