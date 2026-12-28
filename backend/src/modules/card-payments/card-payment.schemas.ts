import { MAX_AMOUNT_IN_CENTS } from "@/common/validations/limits.js";
import { z } from "zod";

export const createIntentSchema = z.strictObject({
  amount: z.number().int().positive().max(MAX_AMOUNT_IN_CENTS),
});
