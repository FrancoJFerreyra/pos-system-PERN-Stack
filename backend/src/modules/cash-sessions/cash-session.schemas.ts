import { createPopulateQuerySchema } from "@/common/validations/common.schemas.js";
import {
  DATE_RANGE_ERROR,
  dateRangeIsOrdered,
  dateRangeShape,
} from "@/common/validations/date-range.schemas.js";
import { paginationQuerySchema } from "@/common/validations/pagination.schemas.js";
import { MAX_AMOUNT_IN_CENTS, MAX_ID } from "@/common/validations/limits.js";
import { CashSessionStatus } from "@/generated/prisma/enums.js";
import { ValidationError } from "@/lib/errors.js";
import { z } from "zod";

export const openCashSessionSchema = z.object({
  openingFloat: z.number().int().min(0).max(MAX_AMOUNT_IN_CENTS),
});

export const closeCashSessionSchema = z.object({
  countedCash: z.number().int().min(0).max(MAX_AMOUNT_IN_CENTS),
});

const cashSessionIdSchema = z.coerce.number().int().positive().max(MAX_ID);

export const parseCashSessionId = (value: unknown) => {
  const id = cashSessionIdSchema.safeParse(value);
  if (!id.success) {
    throw new ValidationError("Invalid cash session id.");
  }
  return id.data;
};

export const CASH_SESSION_ACTOR_RELATIONS = ["openedBy", "closedBy"] as const;

const populateQuerySchema = createPopulateQuerySchema(
  CASH_SESSION_ACTOR_RELATIONS,
);

export const getAllCashSessionQuerySchema = z
  .object({
    status: z.enum(CashSessionStatus).optional(),
  })
  .extend(dateRangeShape)
  .extend(populateQuerySchema.shape)
  .extend(paginationQuerySchema.shape)
  .refine(dateRangeIsOrdered, DATE_RANGE_ERROR);

export const getByIdCashSessionQuerySchema = populateQuerySchema;
