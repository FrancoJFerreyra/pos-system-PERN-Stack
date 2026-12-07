import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requireRole } from "@/middlewares/require-role.js";
import { validateBody } from "@/middlewares/validate-body.js";
import {
  getAllPermissions,
  updatePermissions,
} from "./permission.controller.js";
import { updatePermissionsSchema } from "./permission.schemas.js";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/", getAllPermissions);
router.put("/:role", validateBody(updatePermissionsSchema), updatePermissions);

export default router;
