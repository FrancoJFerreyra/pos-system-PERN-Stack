import { toCents } from "@/shared/utils/currency.utils";
import { z } from "zod";
import { CASH_MOVEMENT_TYPES } from "../types/cash-movement";

/** Largest amount in cents the API stores. */
const MAX_AMOUNT_IN_CENTS = 2_147_483_647;

export const MAX_REASON_LENGTH = 200;

export const cashMovementFormSchema = z.object({
  type: z.enum(CASH_MOVEMENT_TYPES),
  amount: z
    .number({ error: "invalid" })
    .transform(toCents)
    .pipe(
      z
        .number()
        .positive({ message: "min" })
        .max(MAX_AMOUNT_IN_CENTS, { message: "max" }),
    ),
  reason: z
    .string()
    .trim()
    .min(1, { message: "required" })
    .max(MAX_REASON_LENGTH, { message: "max" }),
});

export type CashMovementFormInput = z.input<typeof cashMovementFormSchema>;
export type CashMovementFormData = z.output<typeof cashMovementFormSchema>;
