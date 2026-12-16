import { beforeEach, describe, expect, it } from "vitest";
import type { CartProduct } from "../types/cart";
import { useCartStore } from "./cart.store";

const coffee = { id: 1, name: "Coffee", price: 250, taxRate: 0 } as CartProduct;
const bread = { id: 2, name: "Bread", price: 100, taxRate: 0 } as CartProduct;

const cart = () => useCartStore.getState();

describe("cart sale id", () => {
  beforeEach(() => cart().clear());

  it("is born with the first product and survives later changes", () => {
    expect(cart().saleId).toBeNull();

    cart().addItem(coffee);
    const { saleId } = cart();
    cart().addItem(bread);
    cart().setQuantity(coffee.id, 3);
    cart().removeItem(bread.id);

    expect(saleId).toMatch(/^[0-9a-f-]{36}$/);
    expect(cart().saleId).toBe(saleId);
  });

  it.each([
    ["the sale is done", () => cart().clear()],
    ["the last product is removed", () => cart().removeItem(coffee.id)],
    ["its quantity drops to zero", () => cart().setQuantity(coffee.id, 0)],
    ["it is no longer sold", () => cart().applyRefresh([], [coffee.id])],
  ])("is discarded when %s", (_name, empty) => {
    cart().addItem(coffee);

    empty();

    expect(cart().saleId).toBeNull();
  });

  it("is given to a cart saved before sales had one", async () => {
    localStorage.setItem(
      "cart",
      JSON.stringify({
        state: { items: [{ product: coffee, quantity: 1 }] },
        version: 0,
      }),
    );

    await useCartStore.persist.rehydrate();

    expect(cart().saleId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
