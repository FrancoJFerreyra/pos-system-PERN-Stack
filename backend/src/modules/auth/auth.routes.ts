import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { loginRateLimit } from "@/middlewares/login-rate-limit.js";
import { validateBody } from "@/middlewares/validate-body.js";
import {
  getMe,
  login,
  loginWithCard,
  logout,
  refresh,
} from "./auth.controller.js";
import { cardLoginSchema, loginSchema } from "./auth.schemas.js";

const router = Router();

router.post("/login", loginRateLimit, validateBody(loginSchema), login);
router.post(
  "/login/card",
  loginRateLimit,
  validateBody(cardLoginSchema),
  loginWithCard,
);

router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", authenticate, getMe);

export default router;
