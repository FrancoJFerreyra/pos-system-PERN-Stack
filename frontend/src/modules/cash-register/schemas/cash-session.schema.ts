import { toCents } from "@/shared/utils/currency.utils";
import { z } from "zod";

const openingFloatSchema = z
  .number({ error: "invalid" })
  .transform(toCents)
  .pipe(z.number().min(0, { message: "min" }));

/** Largest amount in cents the API stores. */
const MAX_AMOUNT_IN_CENTS = 2_147_483_647;

const countedCashSchema = z
  .number({ error: "invalid" })
  .transform(toCents)
  .pipe(
    z
      .number()
      .min(0, { message: "min" })
      .max(MAX_AMOUNT_IN_CENTS, { message: "max" }),
  );

export const closeCashSessionFormSchema = z.object({
  countedCash: countedCashSchema,
});

export const openCashSessionFormSchema = z.object({
  openingFloat: openingFloatSchema,
});

export type OpenCashSessionFormInput = z.input<
  typeof openCashSessionFormSchema
>;
export type OpenCashSessionForm = z.output<typeof openCashSessionFormSchema>;

export type CloseCashSessionFormInput = z.input<
  typeof closeCashSessionFormSchema
>;
export type CloseCashSessionForm = z.output<typeof closeCashSessionFormSchema>;
