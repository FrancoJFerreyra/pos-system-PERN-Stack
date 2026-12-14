import {
  MAX_AMOUNT_IN_CENTS,
  MAX_ID,
  MAX_LINE_QUANTITY,
  MAX_REASON_LENGTH,
} from "@/common/validations/limits.js";
import { PaymentMethod } from "@/generated/prisma/enums.js";
import { ValidationError } from "@/lib/errors.js";
import { z } from "zod";

const idSchema = z.number().int().positive().max(MAX_ID);

const distinct = <T>(items: T[], key: (item: T) => unknown) =>
  new Set(items.map(key)).size === items.length;

export const createRefundSchema = z.object({
  lines: z
    .array(
      z.object({
        orderLineId: idSchema,
        quantity: z.number().int().positive().max(MAX_LINE_QUANTITY),
      }),
    )
    .min(1)
    .refine((lines) => distinct(lines, (line) => line.orderLineId), {
      message: "Each line can only appear once per refund",
    }),
  // Empty only when the lines cost nothing; the sum is checked with them.
  payments: z
    .array(
      z.object({
        method: z.enum(PaymentMethod),
        amount: z.number().int().positive().max(MAX_AMOUNT_IN_CENTS),
      }),
    )
    .refine((payments) => distinct(payments, (payment) => payment.method), {
      message: "Each method can only appear once per refund",
    }),
  reason: z.string().trim().min(1).max(MAX_REASON_LENGTH),
});

export const parseOrderId = (value: unknown) => {
  const id = z.coerce.number().pipe(idSchema).safeParse(value);
  if (!id.success) {
    throw new ValidationError("Invalid order id.");
  }
  return id.data;
};
