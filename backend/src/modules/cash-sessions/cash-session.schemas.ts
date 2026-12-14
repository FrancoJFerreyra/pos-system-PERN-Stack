import { paginationQuerySchema } from "@/common/validations/pagination.schemas.js";
import { MAX_AMOUNT_IN_CENTS, MAX_ID } from "@/common/validations/limits.js";
import { CashSessionStatus } from "@/generated/prisma/enums.js";
import { z } from "zod";

export const openCashSessionSchema = z.object({
  openingFloat: z.number().int().min(0).max(MAX_AMOUNT_IN_CENTS),
});

export const closeCashSessionSchema = z.object({
  countedCash: z.number().int().min(0).max(MAX_AMOUNT_IN_CENTS),
});

export const cashSessionIdSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(MAX_ID);

export const getAllCashSessionQuerySchema = z
  .object({
    status: z.enum(CashSessionStatus).optional(),
  })
  .extend(paginationQuerySchema.shape);
