import type { Product } from "@/modules/catalog/products/types/product";

export type CartProduct = Pick<
  Product,
  "id" | "name" | "sku" | "price" | "taxRate"
>;

export type CartItem = {
  product: CartProduct;
  quantity: number;
};
