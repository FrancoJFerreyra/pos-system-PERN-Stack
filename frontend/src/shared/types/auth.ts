export type Role = "CASHIER" | "MANAGER" | "ADMIN";

export type PermissionResource =
  "products" | "categories" | "orders" | "cash" | "refunds" | "reports";

/**
 * Refunds are seen with the sale, so only making them is granted; reports can
 * only be seen.
 */
export type Permission =
  | `${Exclude<PermissionResource, "refunds" | "reports">}:${"view" | "manage"}`
  | "refunds:manage"
  | "reports:view";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  name: string;
  lastname: string;
  role: Role;
  permissions: Permission[];
}

/** What login, card login and refresh answer inside the `{ data }` envelope. */
export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}
