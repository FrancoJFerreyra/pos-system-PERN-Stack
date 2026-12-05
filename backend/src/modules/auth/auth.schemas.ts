import { MAX_PASSWORD_LENGTH } from "@/common/validations/limits.js";
import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(50),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});
