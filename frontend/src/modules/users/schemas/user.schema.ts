import { z } from "zod";

// The same limits the API enforces.
const usernameSchema = z
  .string()
  .trim()
  .min(3, { message: "min" })
  .max(50, { message: "max" });
const personNameSchema = z
  .string()
  .trim()
  .min(1, { message: "required" })
  .max(100, { message: "max" });
export const passwordSchema = z
  .string()
  .min(8, { message: "min" })
  .max(128, { message: "max" });

const userFields = {
  username: usernameSchema,
  email: z
    .string()
    .trim()
    .pipe(z.email({ message: "invalid" })),
  name: personNameSchema,
  lastname: personNameSchema,
  role: z.enum(["CASHIER", "MANAGER", "ADMIN"]),
  blocked: z.boolean(),
  /** A new card number, `null` to remove the card, absent to keep it. */
  cardRef: z.string().nullable().optional(),
};

export const createUserFormSchema = z.object({
  ...userFields,
  password: passwordSchema,
});

/** Editing never touches the password, so the empty field is not validated. */
export const updateUserFormSchema = z.object({
  ...userFields,
  password: z.string(),
});

export const resetPasswordFormSchema = z.object({ password: passwordSchema });

export type UserFormInput = z.input<typeof createUserFormSchema>;
export type UserFormData = z.output<typeof createUserFormSchema>;
export type ResetPasswordForm = z.output<typeof resetPasswordFormSchema>;
