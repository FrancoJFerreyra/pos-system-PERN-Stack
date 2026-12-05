import { Router } from "express";
import { validateBody } from "@/middlewares/validate-body.js";
import { login } from "./auth.controller.js";
import { loginSchema } from "./auth.schemas.js";

const router = Router();

router.post("/login", validateBody(loginSchema), login);

export default router;
