import { z } from "zod";
import {
  cardLoginSchema,
  changePasswordSchema,
  loginSchema,
} from "./auth.schemas.js";
import type { authService } from "./auth.service.js";

export type LoginData = z.infer<typeof loginSchema>;
export type ChangePasswordData = z.infer<typeof changePasswordSchema>;
export type CardLoginData = z.infer<typeof cardLoginSchema>;

export type AuthContext = Awaited<ReturnType<typeof authService.authenticate>>;
