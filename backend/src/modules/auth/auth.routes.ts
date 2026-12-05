import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { loginRateLimit } from "@/middlewares/login-rate-limit.js";
import { validateBody } from "@/middlewares/validate-body.js";
import {
  changePassword,
  getMe,
  login,
  loginWithCard,
  logout,
  refresh,
} from "./auth.controller.js";
import {
  cardLoginSchema,
  changePasswordSchema,
  loginSchema,
} from "./auth.schemas.js";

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
// Guessing the current password counts against the same limit as logging in.
router.put(
  "/me/password",
  authenticate,
  loginRateLimit,
  validateBody(changePasswordSchema),
  changePassword,
);

export default router;
