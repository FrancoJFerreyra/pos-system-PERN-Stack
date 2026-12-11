import { z } from "zod";
import { PaginationQuery } from "@/common/http/pagination.js";
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
} from "./user.schemas.js";

export type CreateUserData = z.infer<typeof createUserSchema>;
export type UpdateUserData = z.infer<typeof updateUserSchema>;
export type ResetPasswordData = z.infer<typeof resetPasswordSchema>;
export type GetAllUserQuery = PaginationQuery;
