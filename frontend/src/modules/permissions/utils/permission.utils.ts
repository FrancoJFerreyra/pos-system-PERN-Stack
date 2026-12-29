import type { Permission, PermissionResource } from "@/shared/types/auth";

export const RESOURCES: PermissionResource[] = [
  "products",
  "categories",
  "orders",
  "cash",
  "refunds",
  "reports",
];

export const ACTIONS = ["view", "manage"] as const;

export type Action = (typeof ACTIONS)[number];

/** Whether the API has it: refunds are only made and reports only viewed. */
export const isPermission = (value: string): value is Permission =>
  value !== "refunds:view" && value !== "reports:manage";

/** Grants or takes one permission, keeping `manage` implying `view`. */
export const togglePermission = (
  granted: Permission[],
  resource: PermissionResource,
  action: Action,
): Permission[] => {
  const only = (...names: string[]) => names.filter(isPermission);
  const [view, manage] = [`${resource}:view`, `${resource}:manage`];

  if (only(`${resource}:${action}`).some((name) => granted.includes(name))) {
    const taken = only(...(action === "view" ? [view, manage] : [manage]));
    return granted.filter((item) => !taken.includes(item));
  }
  const added = only(...(action === "manage" ? [view, manage] : [view]));
  return [...new Set([...granted, ...added])];
};

export const samePermissions = (a: Permission[], b: Permission[]) =>
  a.length === b.length && a.every((permission) => b.includes(permission));
