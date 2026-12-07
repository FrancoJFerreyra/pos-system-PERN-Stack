import { MAX_PASSWORD_LENGTH } from "@/common/validations/limits.js";
import { z } from "zod";
import { cardRefSchema, passwordSchema } from "../users/user.schemas.js";

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(50),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export const cardLoginSchema = z.object({ cardRef: cardRefSchema });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  newPassword: passwordSchema,
});
