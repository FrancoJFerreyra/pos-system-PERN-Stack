import { paginationQuerySchema } from "@/common/validations/pagination.schemas.js";
import {
  MAX_CARD_REF_DIGITS,
  MAX_PASSWORD_LENGTH,
  MAX_PERSON_NAME_LENGTH,
  MIN_CARD_REF_DIGITS,
  MIN_PASSWORD_LENGTH,
} from "@/common/validations/limits.js";
import { Role } from "@/generated/prisma/enums.js";
import { z } from "zod";

const usernameSchema = z.string().trim().toLowerCase().min(3).max(50);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH)
  .max(MAX_PASSWORD_LENGTH);
// A string: card numbers exceed what a JavaScript number holds exactly.
export const cardRefSchema = z
  .string()
  .regex(new RegExp(`^\\d{${MIN_CARD_REF_DIGITS},${MAX_CARD_REF_DIGITS}}$`));
const personNameSchema = z.string().trim().min(1).max(MAX_PERSON_NAME_LENGTH);

export const createUserSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  name: personNameSchema,
  lastname: personNameSchema,
  role: z.enum(Role).default(Role.CASHIER),
  cardRef: cardRefSchema.optional(),
});

export const updateUserSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    name: personNameSchema,
    lastname: personNameSchema,
    role: z.enum(Role),
    blocked: z.boolean(),
    /** `null` removes the card. */
    cardRef: cardRefSchema.nullable(),
  })
  .partial();

export const resetPasswordSchema = z.object({ password: passwordSchema });

export const initialAdminSchema = z.object({
  ADMIN_USERNAME: usernameSchema,
  ADMIN_EMAIL: emailSchema,
  ADMIN_PASSWORD: passwordSchema,
});

export const getAllUserQuerySchema = paginationQuerySchema;
