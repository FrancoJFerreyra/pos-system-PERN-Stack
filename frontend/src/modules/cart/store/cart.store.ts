import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CART_STORAGE_KEY } from "@/shared/lib/storage";
import type { CartItem, CartProduct } from "../types/cart";

type CartState = {
  items: CartItem[];
  addItem: (product: CartProduct) => void;
  setQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  /** Takes the current data of the cart's products and drops the removed ones. */
  applyRefresh: (products: CartProduct[], removedIds: number[]) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (product) =>
        set(({ items }) => {
          const existing = items.find((item) => item.product.id === product.id);

          return {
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
        set(({ items }) => ({
          items:
            quantity <= 0
              ? items.filter((item) => item.product.id !== productId)
              : items.map((item) =>
                  item.product.id === productId ? { ...item, quantity } : item,
                ),
        })),
      removeItem: (productId) =>
        set(({ items }) => ({
          items: items.filter((item) => item.product.id !== productId),
        })),
      applyRefresh: (products, removedIds) =>
        set(({ items }) => ({
          items: items
            .filter(({ product }) => !removedIds.includes(product.id))
            .map((item) => {
              const current = products.find(({ id }) => id === item.product.id);
              return current ? { ...item, product: current } : item;
            }),
        })),
      clear: () => set({ items: [] }),
    }),
    { name: CART_STORAGE_KEY },
  ),
);

export const selectItemCount = ({ items }: CartState) =>
  items.reduce((count, item) => count + item.quantity, 0);
