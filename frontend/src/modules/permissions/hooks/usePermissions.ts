import { useResource } from "@/shared/hooks/useResource";
import type { Permission, Role } from "@/shared/types/auth";

const PERMISSIONS_RESOURCE = "permissions" as const;

/** What `GET /permissions` answers; a role is saved with `PUT /:role`. */
export type PermissionMatrix = Record<Role, Permission[]>;

export const usePermissions = (
  options?: Parameters<typeof useResource<PermissionMatrix>>[1],
) => useResource<PermissionMatrix>(PERMISSIONS_RESOURCE, options);
