import { z } from "zod";
import { loginSchema } from "./auth.schemas.js";
import type { authService } from "./auth.service.js";

export type LoginData = z.infer<typeof loginSchema>;

export type AuthContext = Awaited<ReturnType<typeof authService.authenticate>>;
