import { z } from "zod";
import { loginSchema } from "./auth.schemas.js";

export type LoginData = z.infer<typeof loginSchema>;
