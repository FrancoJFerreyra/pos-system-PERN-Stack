import {
  MAX_CARD_REF_DIGITS,
  MAX_PASSWORD_LENGTH,
  MIN_CARD_REF_DIGITS,
} from "@/common/validations/limits.js";
import { z } from "zod";
import { passwordSchema } from "../users/user.schemas.js";

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(50),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export const cardLoginSchema = z.object({
  // A string: card numbers exceed what a JavaScript number holds exactly.
  cardRef: z
    .string()
    .regex(new RegExp(`^\\d{${MIN_CARD_REF_DIGITS},${MAX_CARD_REF_DIGITS}}$`)),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  newPassword: passwordSchema,
});
