import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Product } from "@/modules/catalog/products/types/product";
import { MAX_IDS_PER_REQUEST } from "@/shared/lib/limits";
import { apiClient } from "@/shared/lib/apiClient";
import { showErrorToast } from "@/shared/utils/toast.utils";
import { showCartChangesAlert } from "../components/cartChangesAlert";
import { useCartStore } from "../store/cart.store";
import { detectCartChanges } from "../utils/cart-changes";

const fetchProductsByIds = async (ids: number[]) => {
  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += MAX_IDS_PER_REQUEST) {
    chunks.push(ids.slice(i, i + MAX_IDS_PER_REQUEST));
  }
  const pages = await Promise.all(
    chunks.map((chunk) =>
      apiClient.get<{ data: Product[] }>("/api/products", {
        params: { ids: chunk.join(","), pageSize: MAX_IDS_PER_REQUEST },
      }),
    ),
  );
  return pages.flatMap(({ data }) => data.data);
};

// The page runs this on mount and after a rejected sale; one at a time.
let refreshing: Promise<void> | null = null;

/**
 * Brings the cart's products up to date with the API. The cart outlives price
 * changes, and the product list is paged, so only the cart's own products are
 * asked for. The employee is told what changed before the cart is updated.
 */
export const useCartRefresh = () => {
  const { t } = useTranslation("cart");
  const queryClient = useQueryClient();

  return useCallback(() => {
    refreshing ??= (async () => {
      const { items, applyRefresh } = useCartStore.getState();
      if (items.length === 0) return;

      const current = await fetchProductsByIds(
        items.map(({ product }) => product.id),
      );
      const changes = detectCartChanges(items, current);

      if (changes.priceChanges.length + changes.unavailable.length > 0) {
        await showCartChangesAlert(t, changes);
      }
      applyRefresh(
        current,
        changes.unavailable.map(({ id }) => id),
      );
      // The tiles may still show the old prices.
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    })()
      .catch(() => showErrorToast(t("toast.refreshFailed")))
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  }, [t, queryClient]);
};
