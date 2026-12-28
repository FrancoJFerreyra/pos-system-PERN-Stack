import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/apiClient";

type CardIntent = { paymentIntentId: string; clientSecret: string };

/** Opens a card charge of `amount` cents on the server. */
export const useCardIntent = () =>
  useMutation({
    mutationFn: async (amount: number) => {
      const { data } = await apiClient.post<{ data: CardIntent }>(
        "/api/card-payments/intents",
        { amount },
      );
      return data.data;
    },
  });
