import type { Product } from "@/modules/catalog/products/types/product";
import type { CartItem } from "../types/cart";

export type PriceChange = {
  name: string;
  previousPrice: number;
  currentPrice: number;
};

export type CartChanges = {
  priceChanges: PriceChange[];
  /** Products of the cart that are inactive or no longer exist. */
  unavailable: CartItem["product"][];
};

/** Compares what the cart holds with the products as the API has them now. */
export const detectCartChanges = (
  items: CartItem[],
  current: Product[],
): CartChanges => {
  const currentById = new Map(current.map((product) => [product.id, product]));
  const changes: CartChanges = { priceChanges: [], unavailable: [] };

  for (const { product } of items) {
    const fresh = currentById.get(product.id);
    if (!fresh?.isActive) {
      changes.unavailable.push(product);
    } else if (fresh.price !== product.price) {
      changes.priceChanges.push({
        name: fresh.name,
        previousPrice: product.price,
        currentPrice: fresh.price,
      });
    }
  }

  return changes;
};
