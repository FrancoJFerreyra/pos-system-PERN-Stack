import type { Permission } from "@/shared/types/auth";

/**
 * What each view needs, all of it, to be reachable. A view that also reads
 * another resource lists that permission too. The router, the sidebar and the
 * buttons that lead to a view read it from here.
 */
export const VIEW_PERMISSIONS = {
  cart: ["orders:manage", "products:view"],
  cashRegister: ["cash:view"],
  sales: ["orders:view"],
  // A subpage of sales: it asks for that view too.
  cashHistory: ["orders:view", "cash:view"],
  products: ["products:view"],
  // The form loads the categories to choose from.
  productForm: ["products:manage", "categories:view"],
  categories: ["categories:view"],
  categoryForm: ["categories:manage"],
} satisfies Record<string, Permission[]>;
