import { z } from "zod";
import { PERMISSIONS } from "./permission.catalog.js";

export const updatePermissionsSchema = z.strictObject({
  permissions: z.array(z.enum(PERMISSIONS)),
});
