import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CART_STORAGE_KEY } from "@/shared/lib/storage";
import { createUuid } from "@/shared/utils/uuid.utils";
import type { CartItem, CartProduct } from "../types/cart";

type CartState = {
  items: CartItem[];
  /**
   * Names the sale being built, so the server stores it once however many
   * times it is sent. It lasts as long as the cart has something in it.
   */
  saleId: string | null;
  addItem: (product: CartProduct) => void;
  setQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  /** Takes the current data of the cart's products and drops the removed ones. */
  applyRefresh: (products: CartProduct[], removedIds: number[]) => void;
  clear: () => void;
};

/** An emptied cart is a different sale the next time it is filled. */
const withItems = (items: CartItem[]) =>
  items.length ? { items } : { items, saleId: null };

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      saleId: null,
      addItem: (product) =>
        set(({ items, saleId }) => {
          const existing = items.find((item) => item.product.id === product.id);

          return {
            saleId: saleId ?? createUuid(),
            items: existing
              ? items.map((item) =>
                  item.product.id === product.id
                    ? { ...item, quantity: item.quantity + 1 }
                    : item,
                )
              : [...items, { product, quantity: 1 }],
          };
        }),
      setQuantity: (productId, quantity) =>
        set(({ items }) =>
          withItems(
            quantity <= 0
              ? items.filter((item) => item.product.id !== productId)
              : items.map((item) =>
                  item.product.id === productId ? { ...item, quantity } : item,
                ),
          ),
        ),
      removeItem: (productId) =>
        set(({ items }) =>
          withItems(items.filter((item) => item.product.id !== productId)),
        ),
      applyRefresh: (products, removedIds) =>
        set(({ items }) =>
          withItems(
            items
              .filter(({ product }) => !removedIds.includes(product.id))
              .map((item) => {
                const current = products.find(
                  ({ id }) => id === item.product.id,
                );
                return current ? { ...item, product: current } : item;
              }),
          ),
        ),
      clear: () => set({ items: [], saleId: null }),
    }),
    {
      name: CART_STORAGE_KEY,
      version: 1,
      // Carts saved before sales had an id get one.
      migrate: (saved) => {
        const { items } = saved as Pick<CartState, "items">;
        return { items, saleId: items.length ? createUuid() : null };
      },
    },
  ),
);

export const selectItemCount = ({ items }: CartState) =>
  items.reduce((count, item) => count + item.quantity, 0);
