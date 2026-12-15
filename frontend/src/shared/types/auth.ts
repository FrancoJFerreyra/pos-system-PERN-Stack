export type Role = "CASHIER" | "MANAGER" | "ADMIN";

export type PermissionResource =
  "products" | "categories" | "orders" | "cash" | "refunds";

/** Refunds are seen with the sale, so only making them is granted. */
export type Permission =
  | `${Exclude<PermissionResource, "refunds">}:${"view" | "manage"}`
  | "refunds:manage";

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
