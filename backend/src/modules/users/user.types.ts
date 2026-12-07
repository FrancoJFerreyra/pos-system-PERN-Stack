import { z } from "zod";
import { createUserSchema } from "./user.schemas.js";

export type CreateUserData = z.infer<typeof createUserSchema>;
