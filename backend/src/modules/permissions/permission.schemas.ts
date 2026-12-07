import { z } from "zod";
import { PERMISSIONS } from "./permission.catalog.js";

export const updatePermissionsSchema = z.object({
  permissions: z.array(z.enum(PERMISSIONS)),
});
