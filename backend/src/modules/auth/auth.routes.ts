import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { getMe, login } from "./auth.controller.js";
import { loginSchema } from "./auth.schemas.js";

const router = Router();

router.post("/login", validateBody(loginSchema), login);

router.get("/me", authenticate, getMe);

export default router;
