import type { Request, RequestHandler } from "express";
import { ForbiddenError } from "@/lib/errors.js";
import type { Permission } from "@/modules/permissions/permission.catalog.js";
import { permissionService } from "@/modules/permissions/permission.service.js";

/**
 * Goes after `authenticate`. Permissions are read now, so a change an admin
 * just made applies to the next request.
 */
export const requireAccess =
  (
    isAllowed: (permissions: Permission[], req: Request) => boolean,
  ): RequestHandler<any, any, any, any> =>
  async (req, _res, next) => {
    const permissions = await permissionService.getByRole(req.auth!.user.role);
    if (!isAllowed(permissions, req)) {
      throw new ForbiddenError("You are not allowed to do this.");
    }
    next();
  };

export const requirePermission = (permission: Permission) =>
  requireAccess((permissions) => permissions.includes(permission));
