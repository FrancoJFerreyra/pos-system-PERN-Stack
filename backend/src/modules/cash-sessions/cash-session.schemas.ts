import { MAX_AMOUNT_IN_CENTS } from "@/common/validations/limits.js";
import { CashSessionStatus } from "@/generated/prisma/enums.js";
import { z } from "zod";

export const openCashSessionSchema = z.object({
  openingFloat: z.number().int().min(0).max(MAX_AMOUNT_IN_CENTS),
});

export const getAllCashSessionQuerySchema = z.object({
  status: z.enum(CashSessionStatus).optional(),
});
