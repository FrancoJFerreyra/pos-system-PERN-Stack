import { Role } from "@/generated/prisma/enums.js";
import { ForbiddenError, ResourceNotFoundError } from "@/lib/errors.js";
import {
  DEFAULT_PERMISSIONS,
  EDITABLE_ROLES,
  EditableRole,
  normalizePermissions,
  Permission,
  PERMISSIONS,
} from "./permission.catalog.js";
import { permissionRepository } from "./permission.repository.js";

function toEditableRole(value: string): EditableRole {
  if (value === Role.ADMIN) {
    throw new ForbiddenError("The admin permissions cannot be changed.");
  }
  const role = EDITABLE_ROLES.find((editable) => editable === value);
  if (!role) throw new ResourceNotFoundError("Role", { role: value });
  return role;
}

export const permissionService = {
  async getAll(): Promise<Record<Role, Permission[]>> {
    const rows = await permissionRepository.findAll();
    const stored = (role: EditableRole) => {
      const row = rows.find((candidate) => candidate.role === role);
      // Normalizing on read drops names that no longer exist.
      return row
        ? normalizePermissions(row.permissions)
        : DEFAULT_PERMISSIONS[role];
    };

    return {
      CASHIER: stored("CASHIER"),
      MANAGER: stored("MANAGER"),
      ADMIN: PERMISSIONS,
    };
  },

  async getByRole(role: Role) {
    return (await this.getAll())[role];
  },

  async update(roleName: string, permissions: Permission[]) {
    const role = toEditableRole(roleName);
    const granted = normalizePermissions(permissions);

    await permissionRepository.save(role, granted);
    return granted;
  },
};
