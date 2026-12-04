import { toCents } from "@/shared/utils/currency.utils";
import { z } from "zod";

const openingFloatSchema = z
  .number({ error: "invalid" })
  .transform(toCents)
  .pipe(z.number().min(0, { message: "min" }));

export const openCashSessionFormSchema = z.object({
  openingFloat: openingFloatSchema,
});

export type OpenCashSessionFormInput = z.input<
  typeof openCashSessionFormSchema
>;
export type OpenCashSessionForm = z.output<typeof openCashSessionFormSchema>;
