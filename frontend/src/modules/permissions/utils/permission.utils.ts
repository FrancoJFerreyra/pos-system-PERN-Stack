import type { Permission, PermissionResource } from "@/shared/types/auth";

export const RESOURCES: PermissionResource[] = [
  "products",
  "categories",
  "orders",
  "cash",
];

export const ACTIONS = ["view", "manage"] as const;

export type Action = (typeof ACTIONS)[number];

/** Grants or takes one permission, keeping `manage` implying `view`. */
export const togglePermission = (
  granted: Permission[],
  resource: PermissionResource,
  action: Action,
): Permission[] => {
  const permission: Permission = `${resource}:${action}`;
  const view: Permission = `${resource}:view`;
  const manage: Permission = `${resource}:manage`;

  if (granted.includes(permission)) {
    const taken = action === "view" ? [view, manage] : [manage];
    return granted.filter((item) => !taken.includes(item));
  }
  const added = action === "manage" ? [view, manage] : [view];
  return [...new Set([...granted, ...added])];
};

export const samePermissions = (a: Permission[], b: Permission[]) =>
  a.length === b.length && a.every((permission) => b.includes(permission));
