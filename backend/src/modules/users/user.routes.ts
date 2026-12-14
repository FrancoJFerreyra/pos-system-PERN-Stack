import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requireRole } from "@/middlewares/require-role.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import {
  createUser,
  deleteUser,
  getAllUsers,
  getUserById,
  resetUserPassword,
  updateUser,
} from "./user.controller.js";
import {
  createUserSchema,
  getAllUserQuerySchema,
  resetPasswordSchema,
  updateUserSchema,
} from "./user.schemas.js";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/", validateQuery(getAllUserQuerySchema), getAllUsers);
router.get("/:id", getUserById);
router.post("/", validateBody(createUserSchema), createUser);
router.put("/:id", validateBody(updateUserSchema), updateUser);
router.put(
  "/:id/password",
  validateBody(resetPasswordSchema),
  resetUserPassword,
);
router.delete("/:id", deleteUser);

export default router;
