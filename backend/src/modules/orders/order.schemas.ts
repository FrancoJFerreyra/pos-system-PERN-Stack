import { MAX_LINE_QUANTITY } from "@/common/validations/limits.js";
import { createPopulateQuerySchema } from "@/common/validations/common.schemas.js";
import { OrderStatus } from "@/generated/prisma/enums.js";
import { z } from "zod";

const ORDER_POPULATE_ENTITIES = ["lines"] as const;

const populateQuerySchema = createPopulateQuerySchema(ORDER_POPULATE_ENTITIES);

const orderLineSchema = z.object({
  productId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive().max(MAX_LINE_QUANTITY),
});

export const createOrderSchema = z.object({
  lines: z
    .array(orderLineSchema)
    .min(1)
    .refine(
      (lines) =>
        new Set(lines.map((line) => line.productId)).size === lines.length,
      { message: "Each product can only appear once per order" },
    ),
});

export const getAllOrderQuerySchema = z
  .object({
    status: z.enum(OrderStatus).optional(),
  })
  .extend(populateQuerySchema.shape);

export const getByIdOrderQuerySchema = populateQuerySchema;
