import { createPopulateQuerySchema } from "@/common/validations/common.schemas.js";
import {
  MAX_AMOUNT_IN_CENTS,
  MAX_REASON_LENGTH,
} from "@/common/validations/limits.js";
import { paginationQuerySchema } from "@/common/validations/pagination.schemas.js";
import { CashMovementType } from "@/generated/prisma/enums.js";
import { z } from "zod";

export const createCashMovementSchema = z.object({
  type: z.enum(CashMovementType),
  amount: z.number().int().positive().max(MAX_AMOUNT_IN_CENTS),
  reason: z.string().trim().min(1).max(MAX_REASON_LENGTH),
});

export const CASH_MOVEMENT_ACTOR_RELATIONS = ["user"] as const;

export const getAllCashMovementQuerySchema = createPopulateQuerySchema(
  CASH_MOVEMENT_ACTOR_RELATIONS,
).extend(paginationQuerySchema.shape);
