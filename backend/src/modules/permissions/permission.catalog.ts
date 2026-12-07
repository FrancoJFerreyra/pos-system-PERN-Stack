import { Role } from "@/generated/prisma/enums.js";

const RESOURCES = ["products", "categories", "orders", "cash"] as const;
const ACTIONS = ["view", "manage"] as const;

export type Permission =
  `${(typeof RESOURCES)[number]}:${(typeof ACTIONS)[number]}`;

/** Every permission there is; responses keep this order. */
export const PERMISSIONS: Permission[] = RESOURCES.flatMap((resource) =>
  ACTIONS.map((action) => `${resource}:${action}` as const),
);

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
