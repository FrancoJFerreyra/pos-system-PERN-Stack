import {
  GetAllHandler,
  PatchHandler,
} from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { permissionService } from "./permission.service.js";
import { UpdatePermissionsData } from "./permission.types.js";

const getAllPermissions: GetAllHandler = async (_req, res) => {
  const permissions = await permissionService.getAll();
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: permissions });
};

const updatePermissions: PatchHandler<
  { role: string },
  UpdatePermissionsData
> = async (req, res) => {
  const { data } = req.body;
  const permissions = await permissionService.update(
    req.params.role,
    data.permissions,
  );
  res.status(SUCCESS_STATUS_CODES.UPDATE).json({ data: permissions });
};

export { getAllPermissions, updatePermissions };
