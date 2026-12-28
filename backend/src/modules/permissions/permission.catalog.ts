import { Role } from "@/generated/prisma/enums.js";

/** Each area with what can be done in it. */
const RESOURCE_ACTIONS = {
  products: ["view", "manage"],
  categories: ["view", "manage"],
  orders: ["view", "manage"],
  cash: ["view", "manage"],
  // Seeing refunds comes with `orders:view`; only making them is granted.
  refunds: ["manage"],
  // The money taken, which hints at the cash a blind count must find.
  reports: ["view"],
} as const;

type Resource = keyof typeof RESOURCE_ACTIONS;

export type Permission = {
  [R in Resource]: `${R}:${(typeof RESOURCE_ACTIONS)[R][number]}`;
}[Resource];

/** Every permission there is; responses keep this order. */
export const PERMISSIONS = Object.entries(RESOURCE_ACTIONS).flatMap(
  ([resource, actions]) => actions.map((action) => `${resource}:${action}`),
) as Permission[];

/** Roles an admin can configure. */
export const EDITABLE_ROLES = [Role.CASHIER, Role.MANAGER] as const;

export type EditableRole = (typeof EDITABLE_ROLES)[number];

export const DEFAULT_PERMISSIONS: Record<EditableRole, Permission[]> = {
  CASHIER: ["products:view", "categories:view", "orders:view", "orders:manage"],
  MANAGER: PERMISSIONS,
};

/** Adds the `view` that each `manage` implies, without duplicates. */
export function normalizePermissions(permissions: string[]) {
  const granted = new Set(
    permissions.flatMap((permission) => [
      permission,
      permission.replace(/:manage$/, ":view"),
    ]),
  );
  return PERMISSIONS.filter((permission) => granted.has(permission));
}
