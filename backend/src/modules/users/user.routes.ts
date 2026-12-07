import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requireRole } from "@/middlewares/require-role.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { createUser, getAllUsers, getUserById } from "./user.controller.js";
import { createUserSchema } from "./user.schemas.js";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/", getAllUsers);
router.get("/:id", getUserById);
router.post("/", validateBody(createUserSchema), createUser);

export default router;
