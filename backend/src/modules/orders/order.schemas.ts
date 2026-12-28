import {
  MAX_AMOUNT_IN_CENTS,
  MAX_ID,
  MAX_LINE_QUANTITY,
  MAX_PAYMENTS_PER_ORDER,
} from "@/common/validations/limits.js";
import {
  DATE_RANGE_ERROR,
  dateRangeIsOrdered,
  dateRangeShape,
} from "@/common/validations/date-range.schemas.js";
import { paginationQuerySchema } from "@/common/validations/pagination.schemas.js";
import { createPopulateQuerySchema } from "@/common/validations/common.schemas.js";
import { OrderStatus } from "@/generated/prisma/enums.js";
import { z } from "zod";

export const ORDER_ACTOR_RELATIONS = ["user"] as const;

const ORDER_POPULATE_ENTITIES = [
  "lines",
  "payments",
  "refunds",
  "user",
] as const;

const populateQuerySchema = createPopulateQuerySchema(ORDER_POPULATE_ENTITIES);

const orderLineSchema = z.object({
  productId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive().max(MAX_LINE_QUANTITY),
  // The price the customer was shown. Only a sale charged offline sends it,
  // because the catalogue may have changed by the time it reaches the server.
  unitPrice: z.number().int().nonnegative().max(MAX_AMOUNT_IN_CENTS).optional(),
});

const amountSchema = z.number().int().positive().max(MAX_AMOUNT_IN_CENTS);

// Strict objects: a card is charged exactly, so it cannot carry `tendered`.
const paymentSchema = z.discriminatedUnion("method", [
  z.strictObject({
    method: z.literal("CARD"),
    amount: amountSchema,
    // The Stripe PaymentIntent the customer paid with.
    paymentIntentId: z
      .string()
      .regex(/^pi_[A-Za-z0-9_]+$/)
      .max(255),
  }),
  z
    .strictObject({
      method: z.literal("CASH"),
      amount: amountSchema,
      tendered: amountSchema,
    })
    .refine((payment) => payment.tendered >= payment.amount, {
      message: "tendered must cover the amount",
      path: ["tendered"],
    }),
]);

export const createOrderSchema = z
  .object({
    // Chosen by the device, so a sale sent twice is stored once.
    clientId: z.uuid(),
    // Where and when a sale charged offline was taken; both or neither.
    cashSessionId: z.number().int().positive().max(MAX_ID).optional(),
    chargedAt: z.coerce.date().optional(),
    payments: z.array(paymentSchema).min(1).max(MAX_PAYMENTS_PER_ORDER),
    lines: z
      .array(orderLineSchema)
      .min(1)
      .refine(
        (lines) =>
          new Set(lines.map((line) => line.productId)).size === lines.length,
        { message: "Each product can only appear once per order" },
      ),
  })
  .refine(
    ({ cashSessionId, chargedAt }) =>
      (cashSessionId === undefined) === (chargedAt === undefined),
    {
      message: "cashSessionId and chargedAt go together",
      path: ["chargedAt"],
    },
  )
  .refine(
    ({ cashSessionId, lines }) =>
      cashSessionId !== undefined ||
      lines.every((line) => line.unitPrice === undefined),
    {
      message: "unitPrice is only for a sale charged offline",
      path: ["lines"],
    },
  );

export const getAllOrderQuerySchema = z
  .object({
    status: z.enum(OrderStatus).optional(),
    cashSessionId: z.coerce.number().int().positive().max(MAX_ID).optional(),
  })
  .extend(dateRangeShape)
  .extend(populateQuerySchema.shape)
  .extend(paginationQuerySchema.shape)
  .refine(dateRangeIsOrdered, DATE_RANGE_ERROR);

export const getByIdOrderQuerySchema = populateQuerySchema;
