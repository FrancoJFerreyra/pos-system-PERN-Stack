import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@/common/validations/limits.js";
import { z } from "zod";

const usernameSchema = z.string().trim().toLowerCase().min(3).max(50);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH)
  .max(MAX_PASSWORD_LENGTH);

export const initialAdminSchema = z.object({
  ADMIN_USERNAME: usernameSchema,
  ADMIN_EMAIL: emailSchema,
  ADMIN_PASSWORD: passwordSchema,
});
