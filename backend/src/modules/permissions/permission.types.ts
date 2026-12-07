import { z } from "zod";
import { updatePermissionsSchema } from "./permission.schemas.js";

export type UpdatePermissionsData = z.infer<typeof updatePermissionsSchema>;
